// Hats for the critters. Each opens once you have enough stars, counted over every game. A hat sits on top of the head, facing forward.
import type * as THREE from 'three';
import { Animals, type Figure, type Kit } from './animals';
import type { SaveData, Tally } from './app';

export const HATS = (() => {
  const P = Math.PI,
    brim = (k: Kit, c: string, r = 0.3, y = 0.02) => k.add('pipe', c, [0, y, 0], [r, 0.022, r]);
  return (
    [
      [
        'Party hat',
        3,
        k => {
          k.add('cone', '#ff8fb0', [0, 0.19, 0], [0.15, 0.19, 0.15]).add('ball', '#ffd257', [0, 0.4, 0], 0.06);
          for (const [a, y] of [
            [0.3, 0.1],
            [2.2, 0.16],
            [4.2, 0.1],
            [1.2, 0.24]
          ])
            k.add('ball', '#fff4e4', [Math.sin(a) * (0.14 - y * 0.3), y, Math.cos(a) * (0.14 - y * 0.3)], 0.026);
        }
      ],
      [
        'Daisy',
        8,
        k => {
          for (let i = 0; i < 7; i++)
            k.add('ball', '#ffffff', [0.17 + Math.cos(i * 0.9) * 0.075, 0.05 + Math.sin(i * 0.9) * 0.075, 0.13], [0.05, 0.05, 0.025]);
          k.add('ball', '#ffcf45', [0.17, 0.05, 0.155], [0.045, 0.045, 0.03]);
        }
      ],
      [
        'Straw hat',
        15,
        k =>
          brim(k, '#eec878', 0.36)
            .add('dome', '#f5d995', [0, 0.02, 0], [0.23, 0.2, 0.23])
            .add('pipe', '#e5614e', [0, 0.055, 0], [0.235, 0.03, 0.235])
      ],
      [
        'Beanie',
        24,
        k =>
          k
            .add('dome', '#6fb7ea', [0, -0.05, 0], [0.29, 0.26, 0.29])
            .add('ring', '#fff4e4', [0, -0.03, 0], [0.255, 0.255, 0.2], [P / 2, 0, 0])
            .add('ball', '#fff4e4', [0, 0.24, 0], 0.08)
      ],
      [
        'Chef hat',
        35,
        k =>
          k
            .add('pipe', '#fffaf0', [0, 0.1, 0], [0.18, 0.1, 0.18])
            .add('ball', '#fffaf0', [0, 0.28, 0], [0.18, 0.13, 0.18])
            .add('ball', '#fffaf0', [0.13, 0.25, 0], 0.13)
            .add('ball', '#fffaf0', [-0.13, 0.25, 0], 0.13)
            .add('ball', '#fffaf0', [0, 0.25, 0.11], 0.13)
      ],
      [
        'Sky Post cap',
        48,
        k =>
          k
            .add('dome', '#4f7fc4', [0, 0, 0], [0.27, 0.19, 0.27])
            .add('ball', '#2f4f86', [0, 0.01, 0.24], [0.2, 0.025, 0.13], [0.15, 0, 0])
            .add('ball', '#ffcf45', [0, 0.1, 0.24], [0.05, 0.05, 0.03])
            .add('ball', '#fff4e4', [0.075, 0.11, 0.24], [0.05, 0.03, 0.015])
            .add('ball', '#fff4e4', [-0.075, 0.11, 0.24], [0.05, 0.03, 0.015])
      ],
      [
        'Strawberry',
        62,
        k => {
          k.add('dome', '#ef5a5f', [0, -0.04, 0], [0.27, 0.33, 0.27]);
          for (let i = 0; i < 9; i++) {
            const a = i * 0.7,
              y = 0.03 + (i % 3) * 0.08;
            k.add('ball', '#ffe9a8', [Math.sin(a) * (0.27 - y * 0.28), y, Math.cos(a) * (0.27 - y * 0.28)], [0.018, 0.026, 0.018]);
          }
          for (let i = 0; i < 5; i++)
            k.add(
              'cone',
              '#6cc46b',
              [Math.cos(i * 1.26) * 0.08, 0.28, Math.sin(i * 1.26) * 0.08],
              [0.04, 0.09, 0.025],
              [0, -i * 1.26, -1.3]
            );
        }
      ],
      [
        'Wizard hat',
        78,
        k => {
          brim(k, '#6d5bc4', 0.33);
          k.add('cone', '#7f6bd8', [0, 0.25, 0], [0.2, 0.24, 0.2]).add('ring', '#ffcf45', [0, 0.06, 0], [0.17, 0.17, 0.12], [P / 2, 0, 0]);
          for (const [x, y] of [
            [0.05, 0.2],
            [-0.05, 0.3],
            [0.02, 0.38]
          ])
            k.add('ball', '#ffe48a', [x, y, 0.2 - y * 0.42 + 0.02], [0.025, 0.025, 0.012]);
        }
      ],
      [
        'Crown',
        95,
        k => {
          k.add('pipe', '#fbc447', [0, 0.06, 0], [0.2, 0.06, 0.2]);
          for (let i = 0; i < 6; i++) {
            const a = (i * P) / 3,
              x = Math.sin(a) * 0.18,
              z = Math.cos(a) * 0.18;
            k.add('cone', '#fbc447', [x, 0.18, z], [0.055, 0.08, 0.055]).add('ball', i % 2 ? '#6fb7ea' : '#ef5a5f', [x, 0.27, z], 0.032);
          }
        }
      ],
      [
        'Little cloud',
        115,
        k => {
          for (const [x, y, z, r] of [
            [0, 0.16, 0, 0.15],
            [-0.15, 0.12, 0, 0.11],
            [0.15, 0.12, 0, 0.11],
            [0.06, 0.24, -0.02, 0.11]
          ])
            k.add('ball', '#dcebf9', [x, y, z], r);
          k.two('ball', '#2b1a22', [0.05, 0.15, 0.14], [0.018, 0.024, 0.012]).two(
            'ball',
            '#ff9cab',
            [0.1, 0.11, 0.125],
            [0.022, 0.014, 0.01]
          );
        }
      ]
    ] as [name: string, stars: number, make: (k: Kit) => unknown][]
  ).map(([name, stars, make]) => ({ name, stars, make }));
})();
export const Hats = {
  geos: [] as THREE.BufferGeometry[],
  lift: { bunny: 0.02, frog: 0.04, chick: 0.03, hedgehog: 0.03, 'lion cub': 0.07, nimbus: 0.1 } as Record<string, number>,
  mesh(h: number) {
    if (!this.geos[h]) {
      const k = new Animals.Kit();
      HATS[h].make(k);
      this.geos[h] = k.done();
    }
    return Animals.ink(this.geos[h]);
  },
  // Puts a hat on a mesh made by Animals.mesh, replacing any it wears. h is undefined for a bare head.
  wear(m: Figure, i: number, h?: number) {
    if (m.userData.hat) {
      m.remove(m.userData.hat);
      m.userData.hat = null;
    }
    if (h === undefined || !HATS[h]) return m;
    const q = this.mesh(h),
      a = Animals.of(i);
    q.position.set(0, 0.43 + (this.lift[a.kind] || 0), 0);
    q.rotation.x = -0.06;
    for (const c of [q, ...q.children]) c.raycast = () => {};
    m.add(q);
    m.userData.hat = q;
    return m;
  },
  stars(S: SaveData) {
    const sum = (o: Tally) => Object.values(o).reduce((a, b) => a + b, 0);
    return sum(S.done) + (['stacks', 'snack', 'trio', 'starlight'] as const).reduce((n, m) => n + sum(S.modes[m].done), 0);
  },
  open(S: SaveData) {
    const n = this.stars(S);
    return HATS.filter(h => h.stars <= n).length;
  }
};
