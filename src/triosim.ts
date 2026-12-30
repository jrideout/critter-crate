// Pure rules and level definitions for Tray Trio. No drawing or DOM in here, so tests run without browser stubs.
import { rng } from './rules';

export type Luggage = 'scarf' | 'teddy' | 'cup' | 'umbrella' | 'book' | 'boot' | 'hat' | 'key' | 'camera' | 'clock' | 'ball' | 'mitten';
export const LUGGAGE: Luggage[] = ['scarf', 'teddy', 'cup', 'umbrella', 'book', 'boot', 'hat', 'key', 'camera', 'clock', 'ball', 'mitten'];
export type TrioDef = [sets: number, kinds: number, wide: number, tall: number, deep: number, tight: number, seed?: number];
export interface Spot {
  x: number;
  y: number;
}
export interface Tile extends Spot {
  id: number;
  z: number;
  k: Luggage;
  on: boolean; // still in the pile
  sx?: number; // where it is drawn in the suitcase, as it slides along
  sy?: number;
}
export interface Pick {
  tray: Tile[];
  shelf: Tile[];
  t: Tile;
  on: boolean;
}
// sets: how many threes, kinds: different things, wide/tall: tiles across and down, deep: layers, tight: how full the tray may get on the known way through, seed: picked by measuring (see tests/balance)
export const trioDef = (i: number): TrioDef =>
  i < 20
    ? (
        [
          [4, 3, 4, 3, 1, 4, 100],
          [7, 5, 5, 4, 2, 5, 200],
          [8, 6, 5, 4, 3, 5, 302],
          [9, 7, 5, 5, 3, 6, 405],
          [10, 8, 5, 5, 3, 6, 516],
          [10, 8, 5, 5, 4, 6, 630],
          [11, 8, 6, 5, 4, 6, 756],
          [12, 9, 6, 5, 4, 6, 822],
          [13, 9, 6, 5, 4, 6, 913],
          [12, 10, 6, 5, 4, 6, 1023],
          [14, 10, 6, 5, 5, 6, 1158],
          [15, 10, 6, 6, 5, 6, 1208],
          [14, 11, 6, 5, 5, 6, 1318],
          [16, 11, 6, 6, 5, 6, 1441],
          [17, 11, 6, 6, 5, 6, 1509],
          [18, 12, 6, 6, 5, 6, 1611],
          [18, 12, 7, 6, 6, 6, 1722],
          [20, 12, 7, 6, 6, 6, 1857],
          [22, 12, 7, 6, 6, 6, 1942],
          [24, 12, 7, 7, 6, 6, 2002]
        ] as TrioDef[]
      )[i]
    : ((R: () => number): TrioDef => [18 + Math.floor(R() * 7), 11 + Math.floor(R() * 2), 7, 6, 5 + Math.floor(R() * 2), 6])(rng(i * 331));
export class TrioGame {
  tiles: Tile[];
  tray: Tile[];
  shelf: Tile[]; // tiles taken out of a full suitcase
  log: Pick[];
  plan: number[]; // an order that wins
  constructor(def: TrioDef, seed: number) {
    const [sets, kinds, wide, tall, deep, tight, own] = def,
      R = rng(own ?? seed),
      n = sets * 3;
    this.tiles = [];
    this.tray = [];
    this.shelf = [];
    this.log = [];
    // Pile: each layer is shifted by half a tile and mirrored left to right, so it looks tidy-messy.
    for (let guard = 0; this.tiles.length < n && guard < 400; guard++)
      for (let z = 0; z < deep && this.tiles.length < n; z++) {
        const o = z % 2 ? 0.5 : 0,
          w = wide - (z % 2),
          h = tall - (z % 2),
          x = Math.floor(R() * w) + o,
          y = Math.floor(R() * h) + o;
        for (const q of [x, wide - 1 - x])
          if (this.tiles.length < n && !this.tiles.some(t => t.z === z && t.x === q && t.y === y))
            this.tiles.push({ id: this.tiles.length, x: q, y, z, k: null! as Luggage, on: true });
      }
    for (let z = deep; this.tiles.length < n; z++)
      for (let x = 0; x < wide && this.tiles.length < n; x++)
        for (let y = 0; y < tall && this.tiles.length < n; y++)
          this.tiles.push({ id: this.tiles.length, x, y, z, k: null! as Luggage, on: true });
    // Pick the pile apart in some order, choosing each tile's picture so that the tray never overflows. That order always wins.
    const pool = Array.from({ length: sets }, (_, i) => i % kinds),
      left = Array<number>(kinds).fill(0),
      first = Math.floor(R() * LUGGAGE.length),
      held = Array<number>(kinds).fill(0),
      gone = new Set<number>();
    for (const k of pool) left[k] += 3;
    this.plan = [];
    while (this.plan.length < n) {
      const open = this.tiles.filter(t => !gone.has(t.id) && !this.covered(t, gone)),
        t = open[Math.floor(R() * open.length)],
        opts: [number, number][] = [];
      for (let k = 0; k < kinds; k++) {
        if (!left[k]) continue;
        held[k]++;
        if (held[k] === 3) held[k] = 0;
        const size = held.reduce((a, b) => a + b),
          most = Math.max(...held);
        if (!size || size + 3 - most <= Math.min(7, tight + 1)) opts.push([k, held[k] === 0 ? 1 : held[k] === 1 ? 2.2 : 1.2]);
        held[k] = held[k] === 0 ? 2 : held[k] - 1;
      }
      let r = R() * opts.reduce((a, o) => a + o[1], 0),
        o = opts[0];
      for (o of opts) if ((r -= o[1]) <= 0) break;
      const k = o[0];
      left[k]--;
      held[k] = (held[k] + 1) % 3;
      t.k = LUGGAGE[(first + k) % LUGGAGE.length];
      gone.add(t.id);
      this.plan.push(t.id);
    }
  }
  covered(t: Tile, gone?: Set<number>) {
    return this.tiles.some(q => q.z > t.z && (gone ? !gone.has(q.id) : q.on) && Math.abs(q.x - t.x) < 1 && Math.abs(q.y - t.y) < 1);
  }
  open() {
    return [...this.shelf, ...this.tiles.filter(t => t.on && !this.covered(t))];
  }
  pick(t: Tile) {
    this.log.push({ tray: this.tray.slice(), shelf: this.shelf.slice(), t, on: t.on });
    t.on = false;
    this.shelf = this.shelf.filter(q => q !== t);
    let i = this.tray.length;
    while (i > 0 && this.tray[i - 1].k !== t.k) i--;
    if (!i) i = this.tray.length;
    this.tray.splice(i, 0, t);
    const same = this.tray.filter(q => q.k === t.k);
    if (same.length === 3) {
      this.tray = this.tray.filter(q => q.k !== t.k);
      return same;
    }
    return null;
  }
  undo() {
    const l = this.log.pop();
    if (!l) return null;
    this.tray = l.tray;
    this.shelf = l.shelf;
    l.t.on = l.on;
    return l.t;
  }
  get won() {
    return !this.tray.length && !this.shelf.length && this.tiles.every(t => !t.on);
  }
  get full() {
    return this.tray.length >= 7;
  }
  // A next tile that still leads to a win, found by trying many careful playthroughs. null when none was found.
  hint(tries = 220) {
    const on = this.tiles.map(t => t.on),
      tray = this.tray,
      shelf = this.shelf,
      log = this.log;
    let ans: Tile | null = null;
    for (let n = 0; n < tries && !ans; n++) {
      this.tiles.forEach((t, i) => {
        t.on = on[i];
      });
      this.tray = tray.slice();
      this.shelf = shelf.slice();
      this.log = [];
      let first: Tile | null = null;
      while (!this.full && !this.won) {
        const ops = this.open();
        if (!ops.length) break;
        const num = (k: Luggage) => this.tray.filter(q => q.k === k).length,
          free: Partial<Record<Luggage, number>> = {};
        for (const o of ops) free[o.k] = (free[o.k] || 0) + 1;
        let best: Tile | null = null,
          bv = -1;
        for (const o of ops) {
          const c = num(o.k),
            v = (c === 2 ? 9 : c + free[o.k]! >= 3 ? 6 + c : c ? 3 : 1) + Math.random() * 4 + o.z * 0.3;
          if (v > bv) {
            bv = v;
            best = o;
          }
        }
        first = first || best;
        this.pick(best!);
      }
      if (this.won) ans = first;
    }
    this.tiles.forEach((t, i) => {
      t.on = on[i];
    });
    this.tray = tray;
    this.shelf = shelf;
    this.log = log;
    return ans;
  }
}
