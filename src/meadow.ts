// The meadow: a floating island that widens as animals, relatives and unpacked things arrive, with up to four more islands raised by cloud fluff.
// Meadow.build fills a group and returns who can be tapped, how wide the main island is and how high the islands reach.
import * as THREE from 'three';
import { rng, type Vec3 } from './rules';
import { Cubes } from './cubes';
import { Animals, type Figure, type Kit } from './animals';
import { Hats } from './hats';
import { THINGS, type SaveData } from './app';

// Someone or something to place: a is an animal (-1 is the cube that still waits), t a thing (-1 is the empty bed), to the island it goes to.
interface Guest {
  a?: number;
  t?: number;
  s?: number;
  gold?: boolean;
  kin?: boolean;
  to?: number;
}
// What each one remembers while the meadow is open. a is -1 for the cube and -2 for a thing.
export interface FolkData {
  a: number;
  y: number;
  t: number;
  s?: number;
  name?: string;
  gold?: boolean;
  kin?: boolean;
  hat?: THREE.Object3D | null;
  nap?: boolean;
  hop?: number;
  turn?: number;
}
export type Folk = Figure & { userData: FolkData };
type Up = (x: number, z: number) => number;
type Plant = [kind: number, x: number, y: number, z: number, s: number, turn: number];

export const Meadow = (() => {
  const V = (...a: Vec3) => new THREE.Vector3(...a),
    PI = Math.PI,
    SPOTS: Vec3[] = [
      [-3.5, 2.5, -7.4],
      [3, 4.3, -8.8],
      [-3.3, 7, -11.4],
      [3, 9, -13]
    ];
  const tree = (k: Kit, x: number, y: number, z: number, s: number, leaf = '#5fb56c') =>
    k
      .add('pipe', '#8a5a3c', [x, y + 0.5 * s, z], [0.13 * s, 0.6 * s, 0.13 * s])
      .add('ball', leaf, [x, y + 1.6 * s, z], [0.75 * s, 0.72 * s, 0.75 * s])
      .add('ball', leaf, [x + 0.5 * s, y + 1.25 * s, z + 0.15 * s], 0.46 * s)
      .add('ball', leaf, [x - 0.48 * s, y + 1.2 * s, z + 0.1 * s], 0.42 * s);
  let lamps: Vec3[] = [];
  const lamp = (k: Kit, x: number, y: number, z: number) =>
    (lamps.push([x, y + 1.55, z]), k)
      .add('pipe', '#6a4a38', [x, y + 0.75, z], [0.05, 0.75, 0.05])
      .add('ball', '#ffe48a', [x, y + 1.55, z], [0.15, 0.19, 0.15])
      .add('cone', '#6a4a38', [x, y + 1.78, z], [0.2, 0.09, 0.2]);
  const hut = (k: Kit, x: number, y: number, z: number, roof: string) =>
    k
      .add('box', '#fff0d8', [x, y + 0.6, z], [0.85, 0.62, 0.7])
      .add('box', roof, [x, y + 1.32, z], [0.76, 0.76, 0.82], [0, 0, PI / 4])
      .add('box', '#fff0d8', [x, y + 0.75, z], [0.8, 0.5, 0.69])
      .add('box', '#a0683f', [x, y + 0.42, z + 0.7], [0.2, 0.4, 0.04])
      .add('ball', '#ffe48a', [x + 0.5, y + 0.72, z + 0.7], [0.15, 0.15, 0.03])
      .add('ball', '#ffe48a', [x - 0.5, y + 0.72, z + 0.7], [0.15, 0.15, 0.03])
      .add('box', '#b0705a', [x + 0.45, y + 2, z - 0.2], [0.13, 0.35, 0.13]);
  const bed = (k: Kit, quilt: string, big = 1) =>
    k
      .add('box', '#b27a4c', [0, 0.2 * big, 0], [0.42 * big, 0.07, 0.68 * big])
      .add('box', '#b27a4c', [0, 0.35 * big, -0.68 * big], [0.46 * big, 0.34 * big, 0.05])
      .add('box', '#b27a4c', [0, 0.24 * big, 0.68 * big], [0.46 * big, 0.2 * big, 0.05])
      .add('ball', '#ffffff', [0, 0.4 * big, -0.42 * big], [0.3 * big, 0.1, 0.18 * big])
      .add('box', quilt, [0, 0.34 * big, 0.1 * big], [0.4 * big, 0.08, 0.5 * big]);
  // One small model for each thing in THINGS, in the same order.
  const MAKE: ((k: Kit) => Kit)[] = [
    k => bed(k, '#f58f8f'),
    k => {
      lamp(k, 0, 0, 0);
      lamps.pop();
      return k;
    },
    k => {
      k.add('ball', '#ffffff', [0, 0.34, 0], 0.34);
      for (let i = 0; i < 3; i++)
        k.add('ball', ['#ff8a73', '#ffd257', '#7cc7ee'][i], [Math.cos(i * 2.1) * 0.06, 0.36, Math.sin(i * 2.1) * 0.06], [0.33, 0.33, 0.33]);
      return k;
    },
    k =>
      k
        .add('box', '#c08a58', [0, 0.35, 0], [0.6, 0.05, 0.2])
        .add('box', '#c08a58', [0, 0.62, -0.2], [0.6, 0.16, 0.04])
        .two('box', '#8a5a3c', [0.5, 0.17, 0], [0.05, 0.17, 0.18]),
    k =>
      k
        .add('cone', '#ffb35c', [0, 0.62, 0], [0.72, 0.62, 0.72])
        .add('cone', '#6a3a2e', [0, 0.4, 0.3], [0.26, 0.4, 0.43])
        .add('ball', '#ff7a66', [0, 1.28, 0], 0.08),
    k =>
      k
        .two('box', '#a8713f', [0.55, 0.75, 0], [0.05, 0.78, 0.05])
        .add('box', '#a8713f', [0, 1.5, 0], [0.65, 0.05, 0.06])
        .two('pipe', '#f3e2c4', [0.25, 0.95, 0], [0.015, 0.55, 0.015])
        .add('box', '#ff8f7a', [0, 0.4, 0], [0.3, 0.04, 0.15]),
    k => {
      k.add('box', '#a8713f', [0, 0.6, -0.12], [0.45, 0.6, 0.04]).two('box', '#a8713f', [0.45, 0.6, 0], [0.04, 0.6, 0.16]);
      for (let i = 0; i < 3; i++) {
        k.add('box', '#a8713f', [0, 0.05 + i * 0.4, 0], [0.45, 0.035, 0.16]);
        for (let j = 0; j < 5; j++)
          k.add(
            'box',
            ['#f27f73', '#ffd257', '#7ecb95', '#86bdf0', '#b09aec'][(i + j) % 5],
            [-0.32 + j * 0.16, 0.23 + i * 0.4, 0],
            [0.055, 0.13, 0.11]
          );
      }
      return k;
    },
    k => {
      for (let i = 0; i < 16; i++)
        k.add('box', (i + (i >> 2)) % 2 ? '#fff4e4' : '#f27f73', [-0.45 + (i % 4) * 0.3, 0.06, -0.45 + (i >> 2) * 0.3], [0.15, 0.02, 0.15]);
      return k.add('ball', '#c08a58', [0.1, 0.2, 0], [0.24, 0.16, 0.18]).add('ring', '#a8713f', [0.1, 0.3, 0], [0.2, 0.2, 0.1]);
    },
    k =>
      k
        .add('pipe', '#fff4e4', [0.2, 0.8, 0], [0.012, 0.85, 0.012], [0, 0, 0.3])
        .add('box', '#ff8fb0', [-0.1, 1.75, 0], [0.28, 0.28, 0.02], [0, 0, 0.9])
        .add('ball', '#ffd257', [0.05, 1.3, 0], 0.06),
    k =>
      k
        .add('pipe', '#ef6a5f', [0, 0.32, 0], [0.38, 0.25, 0.38])
        .add('pipe', '#fff4e4', [0, 0.59, 0], [0.4, 0.035, 0.4])
        .add('pipe', '#fff4e4', [0, 0.06, 0], [0.4, 0.035, 0.4])
        .add('ball', '#c08a58', [0.2, 0.72, 0], [0.3, 0.035, 0.035], [0, 0.5, 0.3]),
    k =>
      k
        .add('ball', '#c98d57', [0, 0.3, 0], [0.26, 0.28, 0.22])
        .add('ball', '#c98d57', [0, 0.68, 0], 0.24)
        .two('ball', '#c98d57', [0.18, 0.88, 0], 0.09)
        .add('ball', '#f0d2ab', [0, 0.63, 0.2], [0.1, 0.08, 0.07])
        .two('ball', '#2b1a22', [0.08, 0.73, 0.2], 0.03)
        .two('ball', '#c98d57', [0.24, 0.1, 0.16], [0.1, 0.09, 0.15])
        .two('ball', '#c98d57', [0.27, 0.38, 0.06], [0.08, 0.15, 0.08]),
    k => bed(k, '#8fb9f0'),
    k =>
      k
        .add('pipe', '#8a5a3c', [0, 0.8, 0], [0.03, 0.85, 0.03])
        .add('dome', '#ff8f7a', [0, 1.45, 0], [0.85, 0.4, 0.85])
        .add('ball', '#fff4e4', [0, 1.88, 0], 0.07),
    k =>
      k
        .add('box', '#f6a6c4', [0, 0.2, 0], [0.32, 0.2, 0.24])
        .add('box', '#fbd3e2', [0, 0.58, -0.22], [0.32, 0.03, 0.22], [1.2, 0, 0])
        .add('cone', '#fff4e4', [0, 0.56, 0], [0.1, 0.14, 0.1])
        .add('ball', '#f0c08a', [0, 0.72, 0], 0.06)
        .add('ball', '#ffcf45', [0.36, 0.22, 0], [0.05, 0.1, 0.05])
  ];
  // Flowers and tufts of grass, each modelled once and planted many times.
  let plants: Plant[] = [],
    beds: THREE.BufferGeometry[] | null = null;
  function plant(land: THREE.Group) {
    beds =
      beds ||
      ['#ffffff', '#ffd75a', '#ff9dbb', null].map(c => {
        const k = new Animals.Kit(false, 0);
        if (!c) {
          for (const [x, a, h] of [
            [-0.05, 0.5, 0.17],
            [0, 0, 0.24],
            [0.05, -0.5, 0.18]
          ])
            k.petal('#6fb953', [x, 0, 0], [0.028, h, 0.02], [0, 0, a], 0.85);
          return k.done();
        }
        k.add('pipe', '#5fa748', [0, 0.09, 0], [0.012, 0.1, 0.012]).petal('#6fb953', [0, 0.02, 0], [0.03, 0.11, 0.012], [0, 0, -1], 0.8);
        for (let i = 0; i < 5; i++) {
          const a = i * 1.257;
          k.add('ball', c, [Math.cos(a) * 0.058, 0.2 + Math.sin(a) * 0.03, 0.012 + Math.sin(a) * 0.05], [0.042, 0.022, 0.042], [0.5, 0, 0]);
        }
        return k.add('ball', c === '#ffd75a' ? '#e58a2e' : '#ffc53d', [0, 0.215, 0.02], [0.034, 0.024, 0.034]).done();
      });
    beds.forEach((g, i) => {
      const list = plants.filter(p => p[0] === i);
      if (!list.length) return;
      const m = new THREE.InstancedMesh(g, Animals.ink(g).material, list.length),
        o = new THREE.Object3D();
      list.forEach(([, x, y, z, s, a], j) => {
        o.position.set(x, y, z);
        o.scale.setScalar(s * 1.25);
        o.rotation.set(0, Math.sin(a) * 0.6, 0);
        o.updateMatrix();
        m.setMatrixAt(j, o.matrix);
      });
      m.receiveShadow = true;
      m.raycast = () => {};
      land.add(m);
    });
  }
  const fence = (k: Kit, R: number, up: Up, from: number, to: number) => {
    const n = Math.round(((to - from) * R) / 0.5),
      at = (i: number): Vec3 => {
        const a = from + ((to - from) * i) / n,
          x = Math.cos(a) * (R - 0.22),
          z = Math.sin(a) * (R - 0.22);
        return [x, up(x, z), z];
      };
    for (let i = 0; i <= n; i++) {
      const [x, y, z] = at(i);
      k.add('pipe', '#b98352', [x, y + 0.2, z], [0.05, 0.25, 0.05]).add('ball', '#c99463', [x, y + 0.45, z], 0.056);
      if (i < n) {
        const b = at(i + 1);
        for (const h of [0.17, 0.34])
          k.tube(
            [
              [x, y + h, z, 0.028],
              [(x + b[0]) / 2, (y + b[1]) / 2 + h, (z + b[2]) / 2, 0.028],
              [b[0], b[1] + h, b[2], 0.028]
            ],
            '#c99463'
          );
      }
    }
  };
  const bush = (k: Kit, x: number, y: number, z: number, s: number, c = '#74bd62') =>
    k
      .add('ball', c, [x, y + 0.16 * s, z], [0.3 * s, 0.26 * s, 0.26 * s])
      .add('ball', c, [x + 0.25 * s, y + 0.1 * s, z + 0.05], 0.19 * s)
      .add('ball', c, [x - 0.24 * s, y + 0.11 * s, z + 0.04], 0.2 * s);
  // An island: a grassy top, a rocky underside, flowers, and a function giving the height of the grass.
  function island(k: Kit, [x, y, z]: Vec3, R: number, seed: number, flowers: number) {
    const r = rng(seed),
      up = (a: number, b: number) => y - 0.4 + 0.4 * Math.sqrt(Math.max(0, 1 - (a * a + b * b) / (R * R)));
    const wave = (n: number, a: number) => Math.sin(a * n + seed) * 0.6 + Math.sin(a * (n * 2 - 1) + seed * 2.3) * 0.4,
      hem = (a: number) => 0.3 + 0.13 * wave(7, a);
    k.loft(
      (t, a) => {
        if (t < 0.8) {
          const q = Math.sin(((t / 0.8) * PI) / 2) * R;
          return V(x + Math.cos(a) * q, y - 0.4 + 0.4 * Math.sqrt(Math.max(0, 1 - (q * q) / (R * R))), z + Math.sin(a) * q);
        }
        const u = (t - 0.8) / 0.2,
          q = R * (1 + 0.035 * Math.sin(u * PI) - 0.05 * u);
        return V(x + Math.cos(a) * q, y - 0.4 - hem(a) * u, z + Math.sin(a) * q);
      },
      40,
      96,
      t => (t < 0.8 ? '#97d873' : t < 0.9 ? '#84c862' : '#6fb553')
    ); // grass that hangs over the edge
    k.loft(
      (t, a) => {
        const deep = R * (0.62 + 0.07 * wave(3, a)),
          step = t + 0.035 * Math.sin(t * PI * 8),
          q =
            R *
            0.95 *
            Math.sqrt(Math.max(0, 1 - t ** 1.7)) *
            (1 + 0.05 * wave(5, a + t) * Math.sin(t * PI)) *
            (1 + 0.022 * Math.sin(t * PI * 8));
        return V(x + Math.cos(a) * q, y - 0.5 - deep * Math.min(1, step), z + Math.sin(a) * q);
      },
      48,
      80,
      t => ['#d0a57a', '#bd8d62', '#a97850', '#946543'][Math.min(3, Math.floor(t * 4 + 1e-6))]
    ); // earth in soft layers
    for (let i = 0; i < flowers; i++) {
      const a = r() * 6.28,
        q = Math.sqrt(r()) * R * 0.93,
        a1 = Math.cos(a) * q,
        b1 = Math.sin(a) * q;
      plants.push([i % 5 < 2 ? 3 : i % 3, x + a1, up(a1, b1) - 0.02, z + b1, 0.8 + r() * 0.5, r() * 6]);
    }
    return up;
  }
  function bridge(k: Kit, a: Vec3, b: Vec3) {
    const n = Math.max(4, Math.round(Math.hypot(a[0] - b[0], a[2] - b[2]) / 0.3)),
      yaw = Math.atan2(b[0] - a[0], b[2] - a[2]);
    for (let i = 0; i <= n; i++) {
      const t = i / n,
        p = [0, 1, 2].map(q => a[q] + (b[q] - a[q]) * t) as Vec3;
      p[1] -= Math.sin(t * PI) * 0.35;
      k.add('box', i % 2 ? '#c08a58' : '#ad7848', p, [0.5, 0.05, 0.12], [0, yaw, 0]);
      if (i % 2 === 0)
        for (const s of [1, -1])
          k.add('pipe', '#8a5a3c', [p[0] + Math.cos(yaw) * s * 0.5, p[1] + 0.22, p[2] - Math.sin(yaw) * s * 0.5], [0.035, 0.24, 0.035]);
    }
  }
  const own: THREE.BufferGeometry[] = [],
    keepOwn = (g: THREE.BufferGeometry) => {
      own.push(g);
      if (g.userData.ink) own.push(g.userData.ink);
      return g;
    }; // shapes made for this visit only, let go at the next one
  return {
    build(land: THREE.Group, S: SaveData, isles: number, wide: boolean) {
      for (const g of own) g.dispose();
      own.length = 0;
      land.traverse(m => {
        if ((m as THREE.InstancedMesh).isInstancedMesh) (m as THREE.InstancedMesh).dispose();
        if ((m as THREE.Sprite).isSprite) (m as THREE.Sprite).material.dispose();
      });
      land.clear();
      lamps = [];
      plants = [];
      const folk: Folk[] = [],
        k = new Animals.Kit(),
        saved = Object.keys(S.done)
          .map(Number)
          .filter(i => S.done[i]),
        n = Animals.LIST.length,
        mine = saved.filter(i => i < n).sort((a, b) => a - b),
        gold = new Set(saved.filter(i => i > n).map(i => Animals.of(i).i)),
        nim = !!S.done[n];
      const kin = Object.keys(S.fam).flatMap(i => Array<number>(Math.min(2, S.fam[+i])).fill(+i)),
        things = Math.min(MAKE.length, S.things),
        spots = SPOTS.slice(0, isles),
        all: Guest[] = [];
      for (const i of mine) all.push({ a: i, s: 1.32, gold: gold.has(i) });
      for (const i of gold) if (!mine.includes(i)) all.push({ a: i, s: 1.32, gold: true });
      if (mine.length < n) all.push({ a: -1 });
      all.splice(Math.min(1, all.length), 0, { t: -1 });
      const extra: Guest[] = [...Array.from({ length: things }, (_, i) => ({ t: i })), ...kin.map(i => ({ a: i, s: 0.92, kin: true }))],
        away: Guest[] = [];
      extra.forEach((e, i) => {
        const to = isles ? i % (isles + 1) : 0;
        to && away.filter(q => q.to === to).length < 7 ? away.push({ ...e, to }) : all.splice((i * 2 + 1) % (all.length + 1), 0, e);
      });
      const R = Math.min(5.6, Math.max(2.5, 1.15 + Math.sqrt(all.length + 1) * 0.66)),
        up = island(k, [0, 0, 0], R, 9, Math.round(R * 14));
      if (wide)
        spots.forEach((_, i) => {
          const s = i % 2 ? 1 : -1;
          spots[i] = [s * (R + (i > 1 ? 8.3 : 3)), [0.7, 1.2, 1.9, 2.4][i], i > 1 ? -4 : -2];
        }); // sideways, the islands spread left and right instead of up
      fence(k, R, up, 3.5, 5.9);
      fence(k, R, up, 1.95, 2.5);
      const place = (e: Guest, x: number, y: number, z: number, turn: number) => {
        let m: Figure;
        if (e.t !== undefined) {
          const q = new Animals.Kit();
          (MAKE[e.t] || ((k: Kit) => bed(k, '#ffc9a3')))(q);
          m = Animals.ink(keepOwn(q.done()));
          m.position.set(x, y - 0.02, z);
          m.userData = { a: -2, name: THINGS[e.t] || 'A bed for whoever’s sleepiest', y, t: 0 };
        } else if (e.a! < 0) {
          m = new THREE.Mesh(Cubes.geo('sleepy'), Cubes.mat);
          m.scale.setScalar(0.62);
          m.position.set(x, y + 0.31, z);
          m.castShadow = true;
          m.userData = { a: -1, y: y + 0.31, t: 0 };
        } else {
          m = Animals.mesh(e.a!, e.gold, undefined, 0);
          m.scale.setScalar(e.s!);
          m.position.set(x, y + 0.47 * e.s!, z);
          m.userData = { a: e.a, gold: e.gold, kin: e.kin, s: e.s, y: y + 0.47 * e.s!, t: Math.random() * 9 };
          if ((S.fed[e.a!] || 0) >= 3 && !e.kin) {
            const b = Animals.bow();
            b.scale.setScalar(0.62);
            b.position.set(0.17, 0.43, 0.12);
            b.raycast = () => {};
            m.add(b);
          }
        }
        if (e.a! >= 0 && !e.kin) Hats.wear(m, e.a!, S.hat[e.a!]);
        m.rotation.y = turn;
        land.add(m);
        folk.push(m as Folk);
      };
      all.forEach((e, i) => {
        const r = (R - 0.8) * Math.sqrt((i + 0.35) / Math.max(5, all.length)),
          a = i * 2.39996 + 0.7,
          x = Math.cos(a) * r,
          z = Math.sin(a) * r;
        place(e, x, up(x, z), z, Math.sin(i * 7.3) * 0.5);
      });
      if (nim) {
        const x = R * 0.1,
          z = R * 0.86,
          y = up(x, z),
          q = new Animals.Kit();
        bed(q, '#cfe6fa', 1.2);
        const b = Animals.ink(keepOwn(q.done()));
        b.position.set(x, y, z);
        b.rotation.y = 1.35;
        land.add(b);
        place({ a: n, s: 1.1 }, x, y + 0.45, z, 0);
      }
      for (const [a, s, c] of [
        [3.95, 1.15],
        [5.4, 1],
        [4.6, 0.9, '#f7a3b8']
      ] as [number, number, string?][]) {
        const x = Math.cos(a) * (R - 0.35),
          z = Math.sin(a) * (R - 0.35);
        tree(k, x, up(x, z), z, s, c);
      }
      {
        const x = -R * 0.84,
          z = R * 0.3;
        lamp(k, x, up(x, z), z);
      }
      for (const [a, s] of [
        [6.05, 1],
        [3.45, 0.9],
        [0.5, 0.8]
      ]) {
        const x = Math.cos(a) * (R - 0.3),
          z = Math.sin(a) * (R - 0.3);
        bush(k, x, up(x, z), z, s);
      }
      let last: Vec3 = [-R * 0.55, 0.02, -R * 0.72];
      spots.forEach((p, i) => {
        const r = 2.5,
          h = island(k, p, r, 20 + i, 22),
          side = p[0] < 0 ? 1 : -1;
        if (wide) {
          const o = spots[i - 2];
          bridge(k, o ? [o[0] - side * r * 0.85, o[1], o[2] - 0.3] : [-side * R * 0.9, up(-side * R * 0.9, -R * 0.25), -R * 0.25], [
            p[0] + side * r * 0.85,
            p[1],
            p[2] + 0.4
          ]);
        }
        const land1: Vec3 = [p[0] + (i ? side * r * 0.8 : 0.3), p[1], p[2] + (i ? 0.5 : r * 0.9)];
        if (!wide) bridge(k, i ? last : [-R * 0.42, up(-R * 0.42, -R * 0.8), -R * 0.8], land1);
        last = [p[0] + side * r * 0.75, p[1], p[2] - r * 0.45];
        if (i === 0) hut(k, p[0] - 0.9, h(-0.9, -1.1) - 0.1, p[2] - 1.1, '#ee8464');
        if (i === 1) {
          k.add('ball', '#fff0cf', [p[0] + 0.7, p[1] - 0.02, p[2] - 0.7], [1.12, 0.06, 0.85])
            .add('ball', '#7cc9ee', [p[0] + 0.7, p[1] + 0.02, p[2] - 0.7], [1, 0.06, 0.74])
            .add('ball', '#7cc36a', [p[0] + 1.1, p[1] + 0.09, p[2] - 0.6], [0.18, 0.02, 0.16]);
        }
        if (i === 3) hut(k, p[0] + 0.8, h(0.8, -1.1) - 0.1, p[2] - 1.1, '#7a9fe0');
        if (i === 2) {
          tree(k, p[0] - 1.3, h(-1.3, -1), p[2] - 1, 1, '#f7a3b8');
          tree(k, p[0] + 0.4, h(0.4, -1.7), p[2] - 1.7, 0.8, '#ffc169');
        } else tree(k, p[0] + side * (i === 1 ? -1.8 : i ? -1.7 : 1.1), h(1.5, i ? 0.1 : -1.3), p[2] + (i ? 0.1 : -1.3), 0.8);
        lamp(k, p[0] + side * 1.7, h(1.7, 0.9), p[2] + 0.9);
        away
          .filter(e => e.to === i + 1)
          .forEach((e, j) => {
            const a = j * 1.05 - 0.1,
              q = j > 5 ? 0 : 1.35,
              x = Math.cos(a) * q,
              z = 0.35 + Math.sin(a) * q * 0.75;
            place(e, p[0] + x, h(x, z), p[2] + z, Math.sin(j * 5) * 0.4);
          });
      });
      const base = Animals.ink(keepOwn(k.done()));
      base.raycast = () => {};
      land.add(base);
      plant(land);
      const t = spots[isles - 1];
      return {
        folk,
        lamps,
        R,
        low: -R * 0.62 - 0.55,
        reach: wide ? Math.max(R + 0.5, ...spots.map(p => Math.abs(p[0]) + 2.7)) : Math.max(R + 0.35, isles > 1 ? 5.7 : 0),
        high: t
          ? wide
            ? Math.max(R * 0.4 + 2.1, t[1] * 0.91 + (2 - t[2]) * 0.41 + 1.6)
            : t[1] * 0.91 + (2 - t[2]) * 0.41 + 1.8
          : R * 0.4 + 2.1,
        count: mine.length + (nim ? 1 : 0),
        kin: kin.length,
        gold: gold.size
      };
    }
  };
})();
