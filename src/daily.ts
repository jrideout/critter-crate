// Puzzle of the Day. The crate comes from the date alone, so everyone gets the same one, with no server and no connection.
// FROZEN: this file has its own copy of the crate builder, so changes to the levels never change a day's puzzle (it still plays by the rules in rules.js). To change it, add a
// second version that starts on a later date and leave this one alone. dailycheck.js compares ten years of days with a saved list.
import { Puzzle, type Block, type Cell, type Inside, type Kind, type LevelDef, type Shape, type Vec3 } from './rules';

export const Daily = (() => {
  const DIRS: Vec3[] = [
      [1, 0, 0],
      [-1, 0, 0],
      [0, 1, 0],
      [0, -1, 0],
      [0, 0, 1],
      [0, 0, -1]
    ],
    back = (d: number) => d ^ 1,
    key = (x: number, y: number, z: number) => x + ',' + y + ',' + z;
  function rng(seed: number) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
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

  function build(def: LevelDef) {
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
    const rest = [...cells];
    while (rest.length) {
      const opts: [Cell, number, number][] = [];
      for (const c of rest)
        for (let q = 0; q < 6; q++)
          if (ray(c, q, now) === 0) {
            const w = (1 + ray(c, q, full)) * (def.bias > 1 ? 1 + ray(c, q, full) : 1);
            opts.push([c, q, w]);
          }
      let t = R() * opts.reduce((s, o) => s + o[2], 0),
        o = opts[0];
      for (o of opts) if ((t -= o[2]) <= 0) break;
      const c = o[0];
      now.delete(key(c.x, c.y, c.z));
      rest.splice(rest.indexOf(c), 1);
      order.push({ ...c, id: order.length, d: o[1], k: 'plain' });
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
    p.plan = plan;
    p.ok = works();
    p.n = n;
    return p;
  }

  // Gentle on Monday, a proper tangle by Sunday. [shape, size, strength of the arrows (1 or 2), sleepy, friend, shy, dizzy]
  const WEEK: [Shape, Vec3, number, number, number, number, number][][] = [
      [
        ['bun', [5, 5, 3], 2, 6, 5, 7, 4],
        ['arch', [5, 5, 5], 2, 8, 5, 7, 4],
        ['steps', [5, 5, 5], 2, 8, 6, 8, 4],
        ['crown', [5, 5, 5], 2, 6, 5, 9, 4]
      ],
      [
        ['bun', [3, 3, 3], 1, 4, 0, 0, 0],
        ['box', [3, 3, 3], 1, 0, 3, 0, 0],
        ['box', [3, 3, 3], 1, 3, 2, 0, 0]
      ],
      [
        ['box', [3, 3, 3], 1, 3, 0, 4, 0],
        ['bun', [3, 5, 3], 1, 5, 3, 0, 0],
        ['pillar', [3, 5, 3], 1, 4, 0, 3, 0]
      ],
      [
        ['pillar', [3, 5, 3], 2, 4, 3, 0, 2],
        ['gem', [5, 5, 5], 1, 5, 3, 4, 0],
        ['box', [3, 5, 3], 1, 4, 3, 4, 0]
      ],
      [
        ['box', [5, 3, 3], 2, 4, 4, 4, 2],
        ['ears', [5, 5, 3], 1, 6, 4, 4, 0],
        ['gem', [5, 5, 5], 2, 4, 3, 5, 3]
      ],
      [
        ['heart', [5, 5, 3], 2, 5, 4, 5, 2],
        ['pillar', [3, 7, 3], 2, 5, 4, 5, 3],
        ['ball', [5, 5, 5], 2, 6, 4, 5, 3]
      ],
      [
        ['plus', [5, 5, 5], 2, 6, 4, 6, 4],
        ['ears', [5, 5, 3], 2, 6, 5, 6, 3],
        ['whale', [5, 5, 3], 2, 6, 5, 6, 3]
      ]
    ],
    FIRST = 120816,
    MOOD = ['a big one', 'a gentle one', 'an easy one', 'a fair one', 'a tricky one', 'a knotty one', 'a tough one']; // FIRST is the day number of puzzle 1, 29 December 2026
  const weekday = (i: number) => (i - 100000 + 4) % 7; // day 0 was a Thursday
  return {
    FIRST,
    number: (i: number) => i - FIRST + 1,
    mood: (i: number) => MOOD[weekday(i)],
    build(i: number) {
      const list = WEEK[weekday(i)],
        R = rng(i * 7919 + 101),
        [shape, size, bias, sleepy, friend, shy, dizzy] = list[Math.floor(R() * list.length)],
        want = { sleepy, friend: friend * 2, shy, dizzy };
      let p!: Puzzle;
      for (let n = 0; n < 60; n++) {
        p = build({ shape, size, core: 1, bias, kinds: { sleepy, friend, shy, dizzy }, seed: i * 104729 + 13 + n * 7907 });
        if (
          p.ok &&
          (Object.keys(want) as (keyof typeof want)[]).every(k => p.blocks.filter(b => b.k === k).length === want[k]) &&
          p.moves(p.start()).length > 2
        )
          break;
      }
      return p;
    }
  };
})();
