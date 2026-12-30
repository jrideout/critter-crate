// Pure physics simulation for Critter Drop. No drawing or DOM in here, so tests run without browser stubs.
import { rng } from './rules';

export interface Ball {
  id: number;
  k: number; // which critter
  x: number;
  y: number;
  px: number; // where it was a step ago, which gives its speed
  py: number;
  a: number;
  age: number;
  pop: number;
  gone?: boolean;
}
export interface Merge {
  x: number;
  y: number;
  k: number;
  got: number;
  chain: number;
}
export const BALLS: [name: string, animal: number, r: number, color: string][] = [
  ['chick', 6, 17, '#fbd25c'],
  ['hedgehog', 10, 23, '#c99a72'],
  ['bunny', 5, 30, '#f4e6e0'],
  ['otter', 2, 38, '#a08470'],
  ['penguin', 1, 47, '#6f86b3'],
  ['fox', 0, 57, '#f08a43'],
  ['red panda', 3, 68, '#c8683d'],
  ['bear', 9, 80, '#a26a42']
];
export const BOX = { W: 300, H: 372, LINE: 20 };
// What comes down, and until which drop. Bigger critters join in as the night goes on, and they are harder to pair up.
const BAGS: [until: number, bag: number[]][] = [
  [8, [0, 0, 0, 1, 1, 2]],
  [30, [0, 0, 0, 1, 1, 1, 2, 2, 3]],
  [60, [0, 0, 1, 1, 2, 2, 3, 3, 4]],
  [Infinity, [0, 1, 1, 2, 2, 3, 3, 4, 4]]
];
export class DropSim {
  // steady, gentle physics: round things that settle and do not jitter
  R: () => number;
  b: Ball[];
  score: number;
  big: number; // the biggest critter made so far
  chain: number;
  sinceMerge: number;
  hot: number; // how long the pile has been over the line
  end: boolean;
  events: [Ball, Ball][];
  n: number;
  dropped: number;
  bag: number[];
  now: number;
  next: number;
  top?: number;
  constructor(seed: number) {
    this.R = rng(seed);
    this.b = [];
    this.score = 0;
    this.big = 0;
    this.chain = 0;
    this.sinceMerge = 9;
    this.hot = 0;
    this.end = false;
    this.events = [];
    this.n = 0;
    this.dropped = 0;
    this.bag = [];
    this.now = this.pick();
    this.next = this.pick();
  }
  pick() {
    if (!this.bag.length) {
      this.bag = [...BAGS[BAGS.findIndex(([until]) => this.dropped < until)][1]];
      for (let i = this.bag.length - 1; i > 0; i--) {
        const j = Math.floor(this.R() * (i + 1));
        [this.bag[i], this.bag[j]] = [this.bag[j], this.bag[i]];
      }
    }
    return this.bag.pop()!;
  } // drawn from a bag, so there are no long unlucky runs
  drop(x: number) {
    const r = BALLS[this.now][2];
    x = Math.max(r, Math.min(BOX.W - r, x));
    this.dropped++;
    this.b.push({ id: this.n++, k: this.now, x, y: -r - 14, px: x, py: -r - 16, a: 0, age: 0, pop: 0 });
    this.now = this.next;
    this.next = this.pick();
  }
  step(h: number) {
    this.sinceMerge += h;
    if (this.sinceMerge > 1.4) this.chain = 0;
    for (const q of this.b) {
      const vx = (q.x - q.px) * 0.985,
        vy = (q.y - q.py) * 0.992;
      q.px = q.x;
      q.py = q.y;
      q.x += Math.max(-6, Math.min(6, vx));
      q.y += Math.max(-8, Math.min(8, vy + 1500 * h * h));
      q.age += h;
      q.pop = Math.max(0, q.pop - h * 3);
    }
    for (let n = 0; n < 7; n++) {
      for (let i = 0; i < this.b.length; i++)
        for (let j = i + 1; j < this.b.length; j++) {
          const p = this.b[i],
            q = this.b[j],
            R = BALLS[p.k][2] + BALLS[q.k][2];
          let dx = q.x - p.x,
            dy = q.y - p.y;
          if (Math.abs(dx) > R || Math.abs(dy) > R) continue;
          const d = Math.hypot(dx, dy) || 0.01;
          if (d >= R) continue;
          if (p.k === q.k && !p.gone && !q.gone) {
            p.gone = q.gone = true;
            this.events.push([p, q]);
            continue;
          }
          if (p.gone || q.gone) continue;
          const mp = BALLS[p.k][2] ** 2,
            mq = BALLS[q.k][2] ** 2,
            f = ((R - d) / d) * 0.55;
          dx *= f;
          dy *= f;
          const wp = mq / (mp + mq),
            wq = 1 - wp;
          p.x -= dx * wp;
          p.y -= dy * wp;
          q.x += dx * wq;
          q.y += dy * wq;
          if (n === 6) {
            const tx = -(q.y - p.y) / d,
              ty = (q.x - p.x) / d,
              rv = (q.x - q.px - (p.x - p.px)) * tx + (q.y - q.py - (p.y - p.py)) * ty;
            p.px -= rv * tx * 0.12 * wp;
            p.py -= rv * ty * 0.12 * wp;
            q.px += rv * tx * 0.12 * wq;
            q.py += rv * ty * 0.12 * wq;
          }
        }
      for (const q of this.b) {
        const r = BALLS[q.k][2];
        if (q.x < r) q.x = r;
        if (q.x > BOX.W - r) q.x = BOX.W - r;
        if (q.y > BOX.H - r) {
          q.y = BOX.H - r;
          q.px += (q.x - q.px) * 0.08;
        }
      }
    }
    const out: Merge[] = [];
    for (const [p, q] of this.events) {
      this.b = this.b.filter(z => z !== p && z !== q);
      this.chain++;
      this.sinceMerge = 0;
      const x = (p.x + q.x) / 2,
        y = (p.y + q.y) / 2,
        k = p.k + 1,
        got = Math.round((((k + 1) * (k + 2)) / 2) * (k > 7 ? 5 : 1) * (1 + Math.min(4, this.chain - 1) * 0.5));
      this.score += got;
      let n: Ball | null = null;
      if (k <= 7) {
        const r = BALLS[k][2];
        n = { id: this.n++, k, x: Math.max(r, Math.min(BOX.W - r, x)), y: Math.min(BOX.H - r, y), px: x, py: y, a: 0, age: 1, pop: 1 };
        n.px = n.x;
        n.py = n.y;
        this.b.push(n);
        this.big = Math.max(this.big, k);
      } else this.big = 8;
      out.push({ x, y, k, got, chain: this.chain });
    }
    this.events = [];
    let top = 999;
    for (const q of this.b) {
      if (q.age > 1.2 && Math.abs(q.y - q.py) < 1.2) top = Math.min(top, q.y - BALLS[q.k][2]);
    }
    this.top = top;
    this.hot = top < BOX.LINE ? this.hot + h : Math.max(0, this.hot - h * 2);
    if (this.hot > 4) this.end = true;
    return out;
  }
}
export const STEPS = [500, 1000, 1600]; // the score for each star
