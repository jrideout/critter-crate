// The rules of the puzzle, the level builder and the solver. No drawing in here, so node can run it too.
export type Vec3 = [number, number, number];
export type Kind = 'plain' | 'sleepy' | 'shy' | 'friend' | 'dizzy' | 'frost';
export type Kinds = Partial<Record<Kind, number>>;
export interface Cell {
  x: number;
  y: number;
  z: number;
}
export interface Block extends Cell {
  id: number;
  d: number; // direction, 0 to 5
  k: Kind;
  cyc?: number[]; // dizzy: the four directions it turns through
  at?: number; // dizzy: where in the four it starts
  mate?: number; // friend: the other one's id
  tie?: number; // friend: number of the pair
}
export interface State {
  left: Set<number>; // cubes still there
  awake: Set<number>; // sleepy cubes already woken
  m: number; // send-offs so far
}
export interface Hit {
  gap: number; // free cells before it
  id?: number;
  animal?: boolean;
}
export type Tap =
  | { r: 'wake' }
  | { r: 'shy' }
  | { r: 'frost' }
  | { r: 'go'; go: number[]; dirs: number[] }
  | { r: 'bonk' | 'bump'; go: number[]; dirs: number[]; hits: (Hit | null)[] };
export type Shape = 'box' | 'bun' | 'ball' | 'gem' | 'steps' | 'plus' | 'ears' | 'pillar' | 'heart' | 'crown' | 'whale' | 'arch';
export type Inside = (x: number, y: number, z: number, w: number, h: number, d: number) => unknown;
export interface LevelDef {
  shape: Shape;
  size: Vec3;
  core: number;
  bias: number;
  knot?: number; // how much each cube waits for the ones just before it. Higher means fewer cubes can leave at a time
  kinds: Kinds;
  seed: number;
}
export const DIRS: Vec3[] = [
  [1, 0, 0],
  [-1, 0, 0],
  [0, 1, 0],
  [0, -1, 0],
  [0, 0, 1],
  [0, 0, -1]
];
export const back = (d: number) => d ^ 1,
  key = (x: number, y: number, z: number) => x + ',' + y + ',' + z;

export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class Puzzle {
  blocks: Block[];
  core: Set<string>;
  size: Vec3;
  at: Map<string, number>;
  adj: number[][]; // orthogonal neighbour ids at start, used by frost cubes
  reach: number;
  plan!: number[]; // an order of taps that works
  ok!: boolean;
  n!: number;
  constructor(blocks: Block[], core: Iterable<string>, size: Vec3) {
    // core: the animal's cells, as "x,y,z" strings
    this.blocks = blocks;
    this.core = new Set(core);
    this.size = size;
    this.at = new Map(blocks.map(b => [key(b.x, b.y, b.z), b.id]));
    this.adj = blocks.map(b =>
      DIRS.map(([i, j, k]) => this.at.get(key(b.x + i, b.y + j, b.z + k))).filter((id): id is number => id !== undefined)
    );
    this.reach = 1 + Math.max(...blocks.flatMap(b => [Math.abs(b.x), Math.abs(b.y), Math.abs(b.z)]));
  }
  start(): State {
    return { left: new Set(this.blocks.map(b => b.id)), awake: new Set(), m: 0 };
  }
  copy(s: State): State {
    return { left: new Set(s.left), awake: new Set(s.awake), m: s.m };
  }
  dir(b: Block, m: number) {
    return b.k === 'dizzy' ? b.cyc![(b.at! + m) % 4] : b.d;
  }
  // The fewest taps that could still finish the stack.
  need(s: State) {
    let n = 0;
    for (const id of s.left) {
      const b = this.blocks[id];
      n += b.k === 'friend' ? 0.5 : b.k === 'sleepy' && !s.awake.has(id) ? 2 : 1;
    }
    return n;
  }
  // What does a cube meet if it goes this way? null: nothing. Otherwise { gap: free cells first, id } or { gap, animal: true }.
  // Best friends fly side by side the same way, so they are never in each other's way.
  meets(s: State, b: Block, d: number): Hit | null {
    const [i, j, k] = DIRS[d];
    let x = b.x,
      y = b.y,
      z = b.z;
    for (let n = 0; ; n++) {
      x += i;
      y += j;
      z += k;
      if (Math.max(Math.abs(x), Math.abs(y), Math.abs(z)) > this.reach) return null;
      const c = key(x, y, z);
      if (this.core.has(c)) return { gap: n, animal: true };
      const id = this.at.get(c);
      if (id !== undefined && s.left.has(id) && !(b.k === 'friend' && id === b.mate)) return { gap: n, id };
    }
  }
  // Can a shy cube be tapped from an angle where its face is hidden? True when some other side has a clear view out.
  sneaks(s: State, b: Block) {
    return DIRS.some((_, d) => d !== b.d && !this.meets(s, b, d));
  }
  // A frost cube stays iced in until at least one touching cube leaves.
  frozen(s: State, b: Block) {
    const ns = this.adj[b.id];
    return b.k === 'frost' && ns.length > 0 && ns.every(id => s.left.has(id));
  }
  // Tap a cube. Changes the state when the cube wakes or leaves. seen: is a shy cube's face towards the player?
  tap(s: State, id: number, seen: boolean): Tap {
    const b = this.blocks[id];
    if (this.frozen(s, b)) return { r: 'frost' };
    if (b.k === 'sleepy' && !s.awake.has(id)) {
      s.awake.add(id);
      return { r: 'wake' };
    }
    if (b.k === 'shy' && seen) return { r: 'shy' };
    const go = b.k === 'friend' ? [b, this.blocks[b.mate!]] : [b],
      hits = go.map(q => this.meets(s, q, this.dir(q, s.m)));
    if (hits.some(Boolean))
      return { r: hits.some(h => h && h.animal) ? 'bonk' : 'bump', go: go.map(q => q.id), dirs: go.map(q => this.dir(q, s.m)), hits };
    const dirs = go.map(q => this.dir(q, s.m));
    for (const q of go) s.left.delete(q.id);
    s.m++;
    return { r: 'go', go: go.map(q => q.id), dirs };
  }
  // Every cube that could be sent off now (sleepy ones count: they only need one tap more).
  moves(s: State) {
    const out: number[] = [];
    for (const id of s.left) {
      const b = this.blocks[id];
      if (b.k === 'friend' && b.mate! < id) continue;
      if (this.frozen(s, b)) continue;
      if (b.k === 'shy' && !this.sneaks(s, b)) continue;
      if (!this.meets(s, b, this.dir(b, s.m)) && (b.k !== 'friend' || !this.meets(s, this.blocks[b.mate!], this.blocks[b.mate!].d)))
        out.push(id);
    }
    return out;
  }
  // Find an order that empties the stack. Returns a list of ids, 'stuck' when there is none, or null when it gave up looking.
  solve(from: State, cap = 4000): number[] | 'stuck' | null {
    const seen = new Set<string>();
    let n = 0,
      gave = false;
    const go = (s: State, path: number[]): number[] | null => {
      if (!s.left.size) return path;
      if (n++ > cap) {
        gave = true;
        return null;
      }
      const k = [...s.left].sort((a, b) => a - b).join();
      if (seen.has(k)) return null;
      seen.add(k);
      const ms = this.moves(s);
      ms.sort((a, b) => Number(this.blocks[b].k === 'dizzy') - Number(this.blocks[a].k === 'dizzy'));
      for (const id of ms) {
        const t = this.copy(s);
        t.awake.add(id);
        this.tap(t, id, false);
        const r = go(t, [...path, id]);
        if (r) return r;
        if (gave) return null;
      }
      return null;
    };
    return go(this.copy(from), []) || (gave ? null : 'stuck');
  }
}

// Shapes: which cells are filled. Coordinates are centred, so they are whole numbers for odd sizes and halves for even ones.
const A = Math.abs,
  SHAPES: Record<Shape, Inside> = {
    box: () => true,
    bun: (x, y, z, w, h, d) => !(A(x) === w && A(y) === h && A(z) === d), // corners off
    ball: (x, y, z, w) => x * x + y * y + z * z <= w * w * 1.72,
    gem: (x, y, z, w) => A(x) + A(y) + A(z) <= w * 1.6,
    steps: (x, y, z, w, h) => {
      const up = Math.max(0, y - 1);
      return A(x) <= w - up && A(z) <= w - up;
    },
    plus: (x, y, z) => Number(A(x) <= 1) + Number(A(y) <= 1) + Number(A(z) <= 1) >= 2,
    ears: (x, y, z, w, h) => y < h || (A(x) === w && A(z) <= 1), // a box with two ears
    pillar: (x, y, z, w, h, d) => A(y) === h || !(A(x) === w && A(z) === d),
    heart: (x, y, z) => (y >= 1 ? !(y === 2 && x === 0) : A(x) <= 3 + y - 0.5 && !(y === -2 && A(x) > 1)),
    crown: (x, y, z, w, h, d) => y < h || ((A(x) + A(z)) % 2 === 0 && (A(x) === w || A(z) === d)),
    whale: (x, y, z, w, h) => y < h || x <= 1 - w,
    arch: (x, y, z, w, h) => !(y === -h && A(x) === 0)
  };

export function build(def: LevelDef) {
  const {
      shape,
      size: [w, h, d],
      core: n,
      seed
    } = def,
    R = rng(seed),
    hw = (w - 1) / 2,
    hh = (h - 1) / 2,
    hd = (d - 1) / 2,
    core = new Set<string>(),
    cells: Cell[] = [];
  for (let x = -hw; x <= hw; x++)
    for (let y = -hh; y <= hh; y++)
      for (let z = -hd; z <= hd; z++) {
        if (Math.max(A(x), A(y), A(z)) <= (n - 1) / 2) core.add(key(x, y, z));
        else if (SHAPES[shape](x, y, z, hw, hh, hd)) cells.push({ x, y, z });
      }
  // Take the full stack apart one cube at a time. Whatever way a cube can leave becomes its arrow, so this order always works.
  const full = new Set(cells.map(c => key(c.x, c.y, c.z))),
    now = new Set(full),
    when = new Map<string, number>(), // the turn on which each cube leaves
    knot = def.knot || 0,
    reach = Math.max(hw, hh, hd) + 1,
    order: Block[] = [];
  const ray = (c: Cell, dir: number, set: Set<string>) => {
    const [i, j, k] = DIRS[dir];
    let x = c.x,
      y = c.y,
      z = c.z,
      met = 0;
    for (;;) {
      x += i;
      y += j;
      z += k;
      if (Math.max(A(x), A(y), A(z)) > reach) return met;
      const q = key(x, y, z);
      if (core.has(q)) return -1;
      if (set.has(q)) met++;
    }
  };
  // The last cube to clear this way out, as a share of the turns so far. Nearly 1: it only opened just now.
  const wait = (c: Cell, dir: number) => {
    const [i, j, k] = DIRS[dir];
    let last = 0;
    for (let n = 1; n <= reach * 2; n++) last = Math.max(last, when.get(key(c.x + i * n, c.y + j * n, c.z + k * n)) || 0);
    return order.length ? last / order.length : 0;
  };
  const rest = [...cells];
  while (rest.length) {
    const opts: [Cell, number, number][] = [];
    for (const c of rest)
      for (let q = 0; q < 6; q++)
        if (ray(c, q, now) === 0) {
          const w = Math.pow(1 + ray(c, q, full), def.bias) * (knot ? Math.exp(knot * wait(c, q)) : 1);
          opts.push([c, q, w]);
        }
    let t = R() * opts.reduce((s, o) => s + o[2], 0),
      o = opts[0];
    for (o of opts) if ((t -= o[2]) <= 0) break;
    const c = o[0];
    now.delete(key(c.x, c.y, c.z));
    rest.splice(rest.indexOf(c), 1);
    order.push({ ...c, id: order.length, d: o[1], k: 'plain' });
    when.set(key(c.x, c.y, c.z), order.length);
  }
  const p = new Puzzle(order, core, def.size),
    shuffle = <T>(a: T[]) => {
      for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(R() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
      }
      return a;
    };
  let plan = order.map(b => b.id);
  const kinds = def.kinds || {};
  const works = () => {
    const s = p.start();
    for (const id of plan) {
      const b = p.blocks[id];
      s.awake.add(id);
      if (b.k === 'shy' && !p.sneaks(s, b)) return false;
      if (p.tap(s, id, false).r !== 'go') return false;
    }
    return !s.left.size;
  };
  // Friends: two touching cubes that leave together, the same way. The second one takes over the first one's arrow.
  for (let tie = 0; tie < (kinds.friend || 0); tie++) {
    const pairs: [Block, Block][] = [];
    for (const a of order)
      for (const b of order)
        if (
          b !== a &&
          a.k === 'plain' &&
          b.k === 'plain' &&
          plan.indexOf(a.id) < plan.indexOf(b.id) &&
          A(a.x - b.x) + A(a.y - b.y) + A(a.z - b.z) === 1
        )
          pairs.push([a, b]);
    for (const [a, b] of shuffle(pairs)) {
      const was = plan,
        d = b.d;
      a.k = b.k = 'friend';
      a.mate = b.id;
      b.mate = a.id;
      a.tie = b.tie = tie;
      b.d = a.d;
      plan = plan.filter(i => i !== b.id);
      if (works()) break;
      plan = was;
      b.d = d;
      a.k = b.k = 'plain';
      for (const q of [a, b]) {
        delete q.mate;
        delete q.tie;
      }
    }
  }
  // Shy: must be reachable from behind or the side at its turn.
  const pick = (k: Kind, n: number, ok: (b: Block) => boolean) => {
    for (const b of shuffle(order.filter(b => b.k === 'plain'))) {
      if (n <= 0) break;
      b.k = k;
      if (ok(b)) n--;
      else b.k = 'plain';
    }
  };
  pick('shy', kinds.shy || 0, works);
  pick('sleepy', kinds.sleepy || 0, () => true);
  // Dizzy: turns a quarter each time a cube leaves. Set its starting angle so that it points the right way at its turn, and let it swing past the animal.
  const line = (b: Block) =>
    [0, 1, 2, 3, 4, 5].find(q => {
      const [i, j, k] = DIRS[q];
      for (let s = 1; s <= reach * 2; s++) if (core.has(key(b.x + i * s, b.y + j * s, b.z + k * s))) return true;
      return false;
    });
  let left = kinds.dizzy || 0;
  const last = plan.length;
  const late = (b: Block) => plan.indexOf(b.id) > 1 && plan.indexOf(b.id) < last - 1;
  for (const need of [true, false])
    for (const b of shuffle(order.filter(b => b.k === 'plain' && late(b)))) {
      if (left <= 0) break;
      const t = line(b);
      if (need && (t === undefined || t >> 1 === b.d >> 1)) continue;
      const side = need ? t! : (b.d + 2 + (R() < 0.5 ? 0 : 1)) % 6;
      if (side >> 1 === b.d >> 1) continue;
      const turn = R() < 0.5 ? [b.d, side, back(b.d), back(side)] : [b.d, back(side), back(b.d), side],
        m = plan.indexOf(b.id);
      b.k = 'dizzy';
      b.cyc = turn;
      b.at = ((-m % 4) + 4) % 4;
      left--;
    }
  if (kinds.frost) pick('frost', kinds.frost, b => p.adj[b.id].length > 0 && works());
  p.plan = plan;
  p.ok = works();
  p.n = n;
  return p;
}
