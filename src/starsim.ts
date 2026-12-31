// Pure rules and puzzle generator for Starlight (secret 6th game).
// Generates guaranteed-solvable non-crossing constellation pair-connect puzzles via randomized Hamiltonian path partitioning.
import { rng } from './rules';

export interface StarPair {
  id: number;
  animal: number;
  color: string;
  a: number; // start cell index (row * size + col)
  b: number; // end cell index
  solution: number[]; // guaranteed path from a to b
}

export interface StarDef {
  size: number;
  pairs: number;
  seed: number;
}

export const STAR_COLORS: [animal: number, color: string][] = [
  [0, '#ff8e6b'], // fox - warm coral
  [1, '#79c3ff'], // penguin - sky blue
  [6, '#ffd859'], // chick - starlight gold
  [5, '#ff99c8'], // bunny - blossom pink
  [8, '#7ce09b'], // frog - mint aurora
  [3, '#c792ff'], // red panda - lavender
  [2, '#f5b971'], // otter - amber
  [9, '#72e6e0'] // bear - ice cyan
];

export const starDef = (level: number): StarDef => {
  if (level < 5) return { size: 5, pairs: level < 2 ? 4 : 5, seed: 4101 + level * 97 };
  if (level < 12) return { size: 6, pairs: level < 8 ? 5 : 6, seed: 6203 + level * 131 };
  return { size: 7, pairs: Math.min(8, 6 + (level % 3)), seed: 8309 + level * 173 };
};

const adjacent = (a: number, b: number, size: number) => {
  const ar = Math.floor(a / size),
    ac = a % size,
    br = Math.floor(b / size),
    bc = b % size;
  return Math.abs(ar - br) + Math.abs(ac - bc) === 1;
};

// Generates a random Hamiltonian path on an N x N grid using Jacobson-Matthews backbite moves.
function hamiltonian(size: number, R: () => number): number[] {
  const n = size * size;
  const path: number[] = [];
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      path.push(r * size + (r % 2 === 0 ? c : size - 1 - c));
    }
  }
  const pos = new Int32Array(n);
  const rebuildPos = () => {
    for (let i = 0; i < n; i++) pos[path[i]] = i;
  };
  rebuildPos();

  const dirs = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1]
  ];
  const steps = n * 14;
  for (let s = 0; s < steps; s++) {
    const fromTail = R() < 0.5;
    const endIdx = fromTail ? n - 1 : 0;
    const cell = path[endIdx];
    const r = Math.floor(cell / size),
      c = cell % size;
    const candidates: number[] = [];
    for (const [dr, dc] of dirs) {
      const nr = r + dr,
        nc = c + dc;
      if (nr < 0 || nr >= size || nc < 0 || nc >= size) continue;
      const idx = pos[nr * size + nc];
      if (fromTail ? idx < n - 2 : idx > 1) candidates.push(idx);
    }
    if (!candidates.length) continue;
    const pick = candidates[Math.floor(R() * candidates.length)];
    // Reverse sub-segment to reconnect path into a new Hamiltonian path.
    let lo = fromTail ? pick + 1 : 0,
      hi = fromTail ? n - 1 : pick - 1;
    while (lo < hi) {
      const tmp = path[lo];
      path[lo] = path[hi];
      path[hi] = tmp;
      pos[path[lo]] = lo;
      pos[path[hi]] = hi;
      lo++;
      hi--;
    }
  }
  return path;
}

export class StarGame {
  size: number;
  pairs: StarPair[];
  paths: number[][];
  past: number[][][];
  endpoints: Map<number, number>;

  constructor(def: StarDef) {
    this.size = def.size;
    const R = rng(def.seed);
    const total = def.size * def.size;
    const count = Math.min(def.pairs, STAR_COLORS.length, Math.floor(total / 3));

    let chosen: number[][] | null = null;
    for (let attempt = 0; attempt < 40 && !chosen; attempt++) {
      const full = hamiltonian(def.size, R);
      // Partition `total` into `count` segments of length >= 3.
      const lens = Array<number>(count).fill(3);
      let rem = total - count * 3;
      while (rem > 0) {
        lens[Math.floor(R() * count)]++;
        rem--;
      }
      const segs: number[][] = [];
      let off = 0;
      let ok = true;
      for (const len of lens) {
        const seg = full.slice(off, off + len);
        off += len;
        if (adjacent(seg[0], seg[seg.length - 1], def.size)) {
          ok = false;
          break;
        }
        segs.push(seg);
      }
      if (ok) chosen = segs;
    }

    // Fallback partition if every random attempt had adjacent endpoints (rare on small grids).
    if (!chosen) {
      const full = hamiltonian(def.size, R);
      chosen = [];
      const base = Math.floor(total / count),
        extra = total % count;
      let off = 0;
      for (let i = 0; i < count; i++) {
        const len = base + (i < extra ? 1 : 0);
        chosen.push(full.slice(off, off + len));
        off += len;
      }
    }

    const offset = Math.floor(R() * STAR_COLORS.length);
    this.pairs = chosen.map((seg, i) => {
      const [animal, color] = STAR_COLORS[(offset + i) % STAR_COLORS.length];
      return { id: i, animal, color, a: seg[0], b: seg[seg.length - 1], solution: seg };
    });
    this.endpoints = new Map();
    for (const p of this.pairs) {
      this.endpoints.set(p.a, p.id);
      this.endpoints.set(p.b, p.id);
    }
    this.paths = this.pairs.map(() => []);
    this.past = [];
  }

  snapshot() {
    return this.paths.map(p => p.slice());
  }

  pushPast(before: number[][]) {
    const same = before.every((p, i) => p.length === this.paths[i].length && p.every((v, j) => v === this.paths[i][j]));
    if (!same) this.past.push(before);
  }

  owner(cell: number): number {
    for (let i = 0; i < this.paths.length; i++) if (this.paths[i].includes(cell)) return i;
    return -1;
  }

  isPaired(id: number): boolean {
    const path = this.paths[id],
      pair = this.pairs[id];
    if (path.length < 2) return false;
    const first = path[0],
      last = path[path.length - 1];
    return (first === pair.a && last === pair.b) || (first === pair.b && last === pair.a);
  }

  startDrag(cell: number): number {
    const ep = this.endpoints.get(cell);
    if (ep !== undefined) {
      this.paths[ep] = [cell];
      return ep;
    }
    const own = this.owner(cell);
    if (own >= 0) {
      const idx = this.paths[own].indexOf(cell);
      this.paths[own] = this.paths[own].slice(0, idx + 1);
      return own;
    }
    return -1;
  }

  stepDrag(id: number, cell: number): 'none' | 'moved' | 'back' | 'paired' | 'blocked' {
    const path = this.paths[id];
    if (!path.length) return 'none';
    const tip = path[path.length - 1];
    if (tip === cell) return 'none';
    if (!adjacent(tip, cell, this.size)) return 'none';

    // Backtracking one step
    if (path.length >= 2 && path[path.length - 2] === cell) {
      path.pop();
      return 'back';
    }

    // Already finished this pair? Only backtracking is allowed.
    if (this.isPaired(id)) return 'blocked';

    // Cannot enter another pair's endpoint.
    const ep = this.endpoints.get(cell);
    if (ep !== undefined && ep !== id) return 'blocked';

    // Self-intersection: trim loop back to `cell`.
    const selfIdx = path.indexOf(cell);
    if (selfIdx >= 0) {
      this.paths[id] = path.slice(0, selfIdx + 1);
      return 'back';
    }

    // Cut any other pair's path that occupies `cell`.
    for (let i = 0; i < this.paths.length; i++) {
      if (i === id) continue;
      const hit = this.paths[i].indexOf(cell);
      if (hit >= 0) this.paths[i] = this.paths[i].slice(0, hit);
    }

    path.push(cell);
    return this.isPaired(id) ? 'paired' : 'moved';
  }

  clearPair(id: number) {
    this.paths[id] = [];
  }

  clearAll() {
    this.paths = this.pairs.map(() => []);
  }

  undo(): boolean {
    const prev = this.past.pop();
    if (!prev) return false;
    this.paths = prev;
    return true;
  }

  // Fills one unsolved (or non-solution) pair with its guaranteed constellation path.
  hint(): number {
    const target =
      this.pairs.find(p => !this.isPaired(p.id)) ||
      this.pairs.find(p => {
        const cur = this.paths[p.id];
        return cur.length !== p.solution.length || cur.some((c, i) => c !== p.solution[i]);
      });
    if (!target) return -1;
    const before = this.snapshot();
    const solSet = new Set(target.solution);
    for (let i = 0; i < this.paths.length; i++) {
      if (i === target.id) continue;
      const cut = this.paths[i].findIndex(c => solSet.has(c));
      if (cut >= 0) this.paths[i] = this.paths[i].slice(0, cut);
    }
    this.paths[target.id] = target.solution.slice();
    this.pushPast(before);
    return target.id;
  }

  get paired(): number {
    return this.pairs.filter(p => this.isPaired(p.id)).length;
  }

  get filled(): number {
    const seen = new Set<number>();
    for (const p of this.paths) for (const c of p) seen.add(c);
    return seen.size;
  }

  get won(): boolean {
    return this.paired === this.pairs.length;
  }
}
