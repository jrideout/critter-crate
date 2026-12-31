// The moving background: a flat canvas behind the crate, drawn 30 times a second from small ready-made pictures.
// Each island has its own air. Everything is pale and slow, so the arrows stay easy to read. Still when the device asks for less motion.
type G2 = CanvasRenderingContext2D;
type Picture = [w: number, h: number, draw: (g: G2) => void];
export type Art =
  | 'cloud'
  | 'leaf'
  | 'petal'
  | 'wing'
  | 'land'
  | 'fluff'
  | 'bee'
  | 'bubble'
  | 'fish'
  | 'star'
  | 'moon'
  | 'glow'
  | 'balloon'
  | 'isle'
  | 'shadow'
  | 'flake';
type Thing = Art | 'gull' | 'fly'; // gulls and butterflies are drawn afresh each time, so their wings can move
export type Air = 'leaves' | 'clouds' | 'petals' | 'bees' | 'bubbles' | 'stars' | 'snow';
type Drift = [what: Thing, count: number, size: number, vx: number, vy: number, spin: number, sway: number, alpha: number];
interface Item {
  k: Thing;
  x: number;
  y: number;
  s: number;
  vx: number;
  vy: number;
  vr: number;
  sway: number;
  a: number;
  r: number;
  p: number;
  deep: number;
}
export const Sky = {
  cv: null! as HTMLCanvasElement,
  g: null! as G2,
  // Set by main.ts for each screen: where the light rays start, the middle of the picture, and how dark the shadow is.
  rays: 0,
  cx: 0,
  dim: undefined as number | undefined,
  W: 1,
  H: 1,
  items: [] as Item[],
  theme: '' as Air | '',
  pics: {} as Record<string, HTMLCanvasElement>,
  push: 0,
  t: 0,
  shade: 1,
  init(cv: HTMLCanvasElement) {
    this.cv = cv;
    this.g = cv.getContext('2d')!;
  },
  K: 1,
  size(w: number, h: number) {
    this.K = Math.min(2, window.devicePixelRatio || 1);
    this.W = w;
    this.H = h;
    this.cv.width = Math.round(w * this.K);
    this.cv.height = Math.round(h * this.K);
    const t = this.theme;
    this.theme = '';
    if (t) this.set(t);
  },
  pic(name: string, w: number, h: number, draw: (g: G2) => void) {
    if (!this.pics[name]) {
      const c = document.createElement('canvas');
      const z = name === 'isle' || name === 'cloud' || name === 'land' ? 3 : 2;
      c.width = w * z;
      c.height = h * z;
      const g = c.getContext('2d')!;
      g.scale(z, z);
      g.lineCap = g.lineJoin = 'round';
      draw(g);
      this.pics[name] = c;
    }
    return this.pics[name];
  },
  art: {
    cloud: [
      240,
      110,
      g => {
        g.fillStyle = '#fff';
        for (const [x, y, r] of [
          [60, 72, 32],
          [104, 50, 42],
          [150, 62, 36],
          [190, 78, 26]
        ]) {
          g.beginPath();
          g.arc(x, y, r, 0, 7);
          g.fill();
        }
        g.beginPath();
        g.ellipse(125, 84, 84, 22, 0, 0, 7);
        g.fill();
      }
    ],
    leaf: [
      44,
      44,
      g => {
        g.fillStyle = '#6fbf87';
        g.beginPath();
        g.moveTo(6, 38);
        g.quadraticCurveTo(2, 8, 38, 6);
        g.quadraticCurveTo(40, 38, 6, 38);
        g.fill();
        g.strokeStyle = '#4f9c6a';
        g.lineWidth = 2.5;
        g.beginPath();
        g.moveTo(6, 38);
        g.lineTo(28, 16);
        g.stroke();
      }
    ],
    petal: [
      36,
      36,
      g => {
        g.fillStyle = '#f7a8c9';
        g.beginPath();
        g.moveTo(18, 33);
        g.bezierCurveTo(-6, 16, 10, 0, 18, 9);
        g.bezierCurveTo(26, 0, 42, 16, 18, 33);
        g.fill();
      }
    ],
    wing: [
      30,
      40,
      g => {
        g.scale(1, 1);
        g.lineWidth = 1.5;
        g.strokeStyle = '#c9788f';
        for (const [c, x, y, a, b, r] of [
          ['#ffb9cf', 13, 13, 12, 11, 0.5],
          ['#ffe3a6', 11, 29, 8, 8, 0]
        ] as [string, number, number, number, number, number][]) {
          g.fillStyle = c;
          g.beginPath();
          g.ellipse(x, y, a, b, r, 0, 7);
          g.fill();
          g.stroke();
        }
        g.fillStyle = '#ffffffb0';
        g.beginPath();
        g.arc(11, 11, 3.5, 0, 7);
        g.fill();
        g.fillStyle = '#7a4a3a';
        g.beginPath();
        g.ellipse(28.5, 20, 1.6, 10, 0, 0, 7);
        g.fill();
      }
    ],
    land: [
      580,
      190,
      g => {
        g.fillStyle = '#b98f6b';
        g.beginPath();
        g.moveTo(24, 62);
        g.quadraticCurveTo(70, 120, 150, 122);
        g.quadraticCurveTo(210, 182, 292, 176);
        g.quadraticCurveTo(372, 182, 420, 128);
        g.quadraticCurveTo(510, 118, 556, 62);
        g.fill();
        g.fillStyle = '#a57c5b';
        for (const [x, y, a, b] of [
          [170, 118, 26, 8],
          [330, 146, 34, 9],
          [440, 108, 20, 7]
        ]) {
          g.beginPath();
          g.ellipse(x, y, a, b, 0, 0, 7);
          g.fill();
        }
        g.fillStyle = '#7fbf72';
        g.beginPath();
        g.ellipse(290, 60, 272, 52, 0, 0, 7);
        g.fill();
        g.fillStyle = '#9bd68a';
        g.beginPath();
        g.ellipse(290, 53, 268, 47, 0, 0, 7);
        g.fill();
        g.fillStyle = '#fff';
        for (const [x, y] of [
          [70, 60],
          [150, 88],
          [420, 90],
          [500, 62],
          [300, 22]
        ])
          for (let i = 0; i < 5; i++) {
            g.beginPath();
            g.arc(x + Math.cos(i * 1.257) * 4, y + Math.sin(i * 1.257) * 3, 2.6, 0, 7);
            g.fill();
          }
      }
    ],
    fluff: [
      40,
      56,
      g => {
        g.strokeStyle = '#fff';
        g.lineWidth = 2;
        for (let i = 0; i < 9; i++) {
          const a = Math.PI + (i / 8) * Math.PI;
          g.beginPath();
          g.moveTo(20, 24);
          g.lineTo(20 + Math.cos(a) * 17, 24 + Math.sin(a) * 19);
          g.stroke();
        }
        g.beginPath();
        g.moveTo(20, 24);
        g.lineTo(20, 48);
        g.stroke();
        g.fillStyle = '#c98f3c';
        g.beginPath();
        g.ellipse(20, 49, 3, 5, 0, 0, 7);
        g.fill();
      }
    ],
    bee: [
      54,
      44,
      g => {
        g.fillStyle = '#ffffffd0';
        for (const x of [22, 32]) {
          g.beginPath();
          g.ellipse(x, 12, 8, 11, x < 25 ? -0.4 : 0.4, 0, 7);
          g.fill();
        }
        g.fillStyle = '#ffb62e';
        g.beginPath();
        g.ellipse(27, 27, 19, 13, 0, 0, 7);
        g.fill();
        g.strokeStyle = '#7a4a2a';
        g.lineWidth = 5;
        for (const x of [21, 31]) {
          g.beginPath();
          g.moveTo(x, 17);
          g.lineTo(x, 37);
          g.stroke();
        }
        g.fillStyle = '#5b3129';
        g.beginPath();
        g.arc(40, 24, 2.5, 0, 7);
        g.fill();
      }
    ],
    bubble: [
      64,
      64,
      g => {
        g.fillStyle = '#ffffff40';
        g.strokeStyle = '#ffffffd0';
        g.lineWidth = 3;
        g.beginPath();
        g.arc(32, 32, 28, 0, 7);
        g.fill();
        g.stroke();
        g.lineWidth = 5;
        g.beginPath();
        g.arc(32, 32, 18, 3.5, 4.5);
        g.stroke();
      }
    ],
    fish: [
      80,
      48,
      g => {
        g.fillStyle = '#fff3d6';
        g.beginPath();
        g.ellipse(46, 24, 28, 17, 0, 0, 7);
        g.fill();
        g.beginPath();
        g.moveTo(24, 24);
        g.lineTo(3, 8);
        g.lineTo(3, 40);
        g.fill();
        g.fillStyle = '#ffb48f';
        g.fillRect(38, 9, 8, 30);
        g.fillStyle = '#3f6f8a';
        g.beginPath();
        g.arc(62, 20, 3.5, 0, 7);
        g.fill();
      }
    ],
    star: [
      32,
      32,
      g => {
        g.fillStyle = '#fff6cf';
        g.beginPath();
        for (let i = 0; i < 8; i++) {
          const a = (i * Math.PI) / 4,
            r = i % 2 ? 4 : 15;
          g.lineTo(16 + Math.cos(a) * r, 16 + Math.sin(a) * r);
        }
        g.fill();
      }
    ],
    moon: [
      150,
      150,
      g => {
        g.fillStyle = '#fff3c9';
        g.beginPath();
        g.arc(75, 75, 52, 0, 7);
        g.fill();
        g.globalCompositeOperation = 'destination-out';
        g.beginPath();
        g.arc(98, 58, 46, 0, 7);
        g.fill();
      }
    ],
    glow: [
      48,
      48,
      g => {
        const q = g.createRadialGradient(24, 24, 0, 24, 24, 24);
        q.addColorStop(0, '#fff7b0');
        q.addColorStop(0.2, '#ffe97acc');
        q.addColorStop(1, '#ffe97a00');
        g.fillStyle = q;
        g.fillRect(0, 0, 48, 48);
      }
    ],
    balloon: [
      80,
      120,
      g => {
        g.fillStyle = '#f9a08c';
        g.beginPath();
        g.ellipse(40, 40, 33, 36, 0, 0, 7);
        g.fill();
        g.fillStyle = '#fff3dc';
        g.beginPath();
        g.ellipse(40, 40, 13, 36, 0, 0, 7);
        g.fill();
        g.strokeStyle = '#a8795a';
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(18, 66);
        g.lineTo(31, 94);
        g.moveTo(62, 66);
        g.lineTo(49, 94);
        g.stroke();
        g.fillStyle = '#b98457';
        g.beginPath();
        g.roundRect(29, 93, 22, 17, 4);
        g.fill();
      }
    ],
    isle: [
      260,
      170,
      g => {
        g.fillStyle = '#b98f6b';
        g.beginPath();
        g.moveTo(18, 70);
        g.quadraticCurveTo(50, 116, 88, 118);
        g.quadraticCurveTo(116, 166, 150, 128);
        g.quadraticCurveTo(214, 120, 242, 70);
        g.fill();
        g.fillStyle = '#93cf83';
        g.beginPath();
        g.ellipse(130, 70, 114, 25, 0, 0, 7);
        g.fill();
        g.fillStyle = '#7d5a40';
        g.fillRect(74, 38, 9, 32);
        g.fillRect(168, 44, 8, 28);
        g.fillStyle = '#6cb878';
        for (const [x, y, r] of [
          [78, 28, 25],
          [60, 40, 15],
          [97, 41, 16],
          [172, 38, 18]
        ]) {
          g.beginPath();
          g.arc(x, y, r, 0, 7);
          g.fill();
        }
      }
    ],
    shadow: [
      256,
      80,
      g => {
        g.scale(1, 80 / 256);
        const q = g.createRadialGradient(128, 128, 0, 128, 128, 128);
        q.addColorStop(0, '#6b3f4a4d');
        q.addColorStop(0.55, '#6b3f4a22');
        q.addColorStop(1, '#6b3f4a00');
        g.fillStyle = q;
        g.fillRect(0, 0, 256, 256);
      }
    ],
    flake: [
      48,
      48,
      g => {
        g.strokeStyle = '#ffffff';
        g.lineWidth = 3.5;
        g.lineCap = 'round';
        for (let i = 0; i < 3; i++) {
          const a = (i * Math.PI) / 3;
          g.beginPath();
          g.moveTo(24 - Math.cos(a) * 18, 24 - Math.sin(a) * 18);
          g.lineTo(24 + Math.cos(a) * 18, 24 + Math.sin(a) * 18);
          g.stroke();
        }
        g.fillStyle = '#dff5ff';
        g.beginPath();
        g.arc(24, 24, 4.5, 0, 7);
        g.fill();
      }
    ]
  } as Record<Art, Picture>,
  // [picture, how many, size, sideways speed, up or down speed, spin, sway, see-through]
  airs: {
    leaves: [
      ['cloud', 3, 0.8, 7, 0, 0, 0, 0.5],
      ['leaf', 13, 0.75, 16, 27, 0.7, 24, 0.75]
    ],
    clouds: [
      ['cloud', 7, 1, 13, 0, 0, 3, 0.75],
      ['balloon', 2, 0.9, 5, -6, 0, 8, 0.85],
      ['gull', 4, 1, 30, 0, 0, 14, 0.9]
    ],
    petals: [
      ['cloud', 3, 0.8, 6, 0, 0, 0, 0.45],
      ['petal', 15, 0.75, 14, 24, 0.9, 26, 0.8],
      ['fly', 3, 1, 18, 0, 0, 34, 0.95]
    ],
    bees: [
      ['cloud', 3, 0.9, 7, 0, 0, 0, 0.6],
      ['fluff', 10, 0.8, 11, -13, 0, 18, 0.8],
      ['bee', 3, 0.85, 26, 0, 0, 30, 0.9]
    ],
    bubbles: [
      ['bubble', 16, 0.6, 0, -26, 0, 14, 0.8],
      ['fish', 5, 0.8, 24, 0, 0, 10, 0.55]
    ],
    stars: [
      ['star', 34, 0.5, 0, 0, 0, 0, 1],
      ['cloud', 3, 0.9, 6, 0, 0, 0, 0.13],
      ['glow', 9, 0.7, 6, -7, 0, 26, 0.9]
    ],
    snow: [
      ['cloud', 4, 0.9, 6, 0, 0, 0, 0.5],
      ['flake', 22, 0.75, 10, 28, 0.5, 22, 0.85],
      ['star', 8, 0.45, 0, 0, 0, 0, 0.7]
    ]
  } as Record<Air, Drift[]>,
  set(theme: Air) {
    if (theme === this.theme) return;
    this.theme = theme;
    const R = Math.random;
    this.items = [];
    const thin = this.W < 600 ? 0.75 : 1.15;
    for (const [k, n, size, vx, vy, vr, sway, a] of this.airs[theme])
      for (let i = 0, m = Math.max(1, Math.round(n * thin)); i < m; i++) {
        const deep = 0.5 + R() * 0.6;
        this.items.push({
          k,
          x: (i + R()) / m,
          y: k === 'cloud' ? 0.06 + R() * 0.75 : k === 'star' ? R() : (i * 0.618 + R() * 0.2) % 1,
          s: size * deep,
          vx: vx * deep,
          vy: vy * deep,
          vr: vr * (R() - 0.5) * 2,
          sway,
          a: a * (0.6 + deep * 0.4),
          r: vr ? R() * 6 : 0,
          p: R() * 6.28,
          deep
        });
      }
  },
  gust(x: number) {
    this.push = Math.max(-150, Math.min(150, this.push + x));
  },
  draw(dt: number, yaw: number, floor: number, wide: number, still: boolean) {
    // floor: where the crate's shadow falls, as a part of the height
    const { g, W, H, K } = this,
      T = (a: number, b: number, c: number, d: number, e: number, f: number) => g.setTransform(a * K, b * K, c * K, d * K, e * K, f * K),
      s = still ? 0 : dt;
    this.t += s;
    const t = this.t;
    T(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, W, H);
    g.globalAlpha = 1;
    const put = (k: Art, x: number, y: number, sx: number, sy: number, r: number, a: number) => {
        const q = this.art[k],
          p = this.pic(k, ...q);
        g.globalAlpha = Math.max(0, Math.min(1, a));
        T(Math.cos(r) * sx, Math.sin(r) * sx, -Math.sin(r) * sy, Math.cos(r) * sy, x, y);
        g.drawImage(p, -q[0] / 2, -q[1] / 2, q[0], q[1]);
      },
      wrap = (v: number, m: number, pad: number) => ((((v + pad) % (m + pad * 2)) + m + pad * 2) % (m + pad * 2)) - pad,
      slide = (d: number) => -yaw * 46 * d;
    if (this.theme === 'bees') {
      T(1, 0, 0, 1, W * 0.5, H * 0.44);
      g.rotate(t * 0.03);
      g.globalAlpha = 0.16;
      g.fillStyle = '#fff';
      const R = Math.hypot(W, H);
      for (let i = 0; i < 9; i++) {
        g.rotate((Math.PI * 2) / 9);
        g.beginPath();
        g.moveTo(0, 0);
        g.lineTo(R, -R * 0.16);
        g.lineTo(R, R * 0.16);
        g.fill();
      }
    }
    if (this.rays) {
      T(1, 0, 0, 1, W * (this.cx || 0.5), H * this.rays);
      g.rotate(t * 0.12);
      g.fillStyle = '#fff8dc';
      const R = Math.min(W, H) * 0.95;
      for (let i = 0; i < 14; i++) {
        g.rotate((Math.PI * 2) / 14);
        const q = g.createRadialGradient(0, 0, 0, 0, 0, R);
        q.addColorStop(0, '#fffbe6');
        q.addColorStop(1, '#fffbe600');
        g.fillStyle = q;
        g.globalAlpha = 0.75;
        g.beginPath();
        g.moveTo(0, 0);
        g.lineTo(R, -R * 0.11);
        g.lineTo(R, R * 0.11);
        g.fill();
      }
    }
    if (this.theme === 'stars') {
      put('moon', W * (floor ? 0.8 : 0.24) + slide(0.12), H * 0.22, 1, 1, -0.2, 0.95);
      const c = t % 9;
      if (c < 0.8 && !still) {
        const n = Math.floor(t / 9),
          x = W * (((n * 0.37) % 0.6) + c * 0.5),
          y = H * (0.08 + ((n * 0.23) % 0.25) + c * 0.16);
        T(1, 0, 0, 1, x, y);
        g.globalAlpha = Math.sin((c / 0.8) * Math.PI) * 0.9;
        g.strokeStyle = '#fff';
        g.lineWidth = 3;
        g.lineCap = 'round';
        g.beginPath();
        g.moveTo(0, 0);
        g.lineTo(-W * 0.13, -H * 0.042);
        g.stroke();
      }
    }
    const each = (o: Item) => {
      o.x += ((o.vx + this.push * o.deep) * s) / W;
      o.y += (o.vy * s) / H;
      o.r += o.vr * s;
      o.x = ((((o.x + 0.15) % 1.3) + 1.3) % 1.3) - 0.15;
      o.y = ((((o.y + 0.1) % 1.2) + 1.2) % 1.2) - 0.1;
      const w = Math.sin(t * 0.9 + o.p),
        x = wrap(o.x * W + slide(o.deep * 0.8) + (o.vy ? w * o.sway : 0), W, 130),
        y = o.y * H + (o.vy ? 0 : w * o.sway);
      if (o.k === 'gull') {
        const f = Math.sin(t * 6 + o.p) * 6;
        T(o.s, 0, 0, o.s, x, y);
        g.globalAlpha = o.a;
        g.strokeStyle = '#fff';
        g.lineWidth = 5;
        g.lineCap = 'round';
        g.beginPath();
        g.moveTo(-22, -f);
        g.quadraticCurveTo(-10, -12 - f * 0.3, 0, 0);
        g.quadraticCurveTo(10, -12 - f * 0.3, 22, -f);
        g.stroke();
      } else if (o.k === 'fly') {
        const f = 0.35 + 0.65 * Math.abs(Math.sin(t * 7 + o.p));
        for (const q of [-1, 1]) {
          const p = this.pic('wing', ...this.art.wing);
          T(-q * f * o.s, 0, 0, o.s, x, y + w * 10);
          g.globalAlpha = o.a;
          g.drawImage(p, -29, -20, 30, 40);
        }
      } else if (o.k === 'star') put('star', o.x * W, o.y * H, o.s, o.s, 0, o.a * (0.35 + 0.65 * Math.abs(Math.sin(t * 0.8 + o.p))));
      else if (o.k === 'glow') put('glow', x, y, o.s, o.s, 0, o.a * (0.4 + 0.6 * Math.abs(Math.sin(t * 1.3 + o.p))));
      else put(o.k, x, y, o.s, o.s, o.k === 'fish' || o.k === 'bee' ? w * 0.12 : o.r, o.a);
    };
    for (const o of this.items) if (o.k === 'cloud') each(o); // clouds stay behind the islands
    const k = Math.min(1.25, 0.5 + W / 1600),
      night = this.theme === 'stars' ? 0.4 : this.theme === 'bubbles' ? 0.35 : 0.62;
    for (const [x, y, z, d] of [
      [0.1, 0.27, 0.62, 0.3],
      [0.93, 0.42, 0.5, 0.25],
      [0.06, 0.74, 0.8, 0.5],
      [0.95, 0.82, 0.95, 0.6]
    ])
      put('isle', wrap(W * x + slide(d), W, 170), H * y + Math.sin(t * 0.5 + x * 9 + y * 5) * 7, z * k, z * k, 0, night);
    for (const o of this.items) if (o.k !== 'cloud') each(o);
    this.push *= Math.exp(-dt * 1.6);
    if (floor)
      put(
        'shadow',
        W * (this.cx || 0.5),
        H * floor,
        (wide / 256) * (1 + Math.sin(t * 1.1) * 0.02),
        (wide / 256) * 0.8,
        0,
        this.dim === undefined ? 1 : this.dim
      );
    T(1, 0, 0, 1, 0, 0);
  }
};
