// Snack Snapper. Swipe across a rope to cut it. Tap bellows to blow, tap a gear to wind its rope in or out. Mushrooms bounce.
import { rng } from './rules';
import { Sound } from './sound';
import { Sky } from './sky';
import { Modes, Flat, type G2 } from './play2d';
import { App } from './app';
import { SNACK, SnackSim, type SnackDef, type Spot, type Step } from './snacksim';
import { SNACK_LEVELS } from './snacklevels';

type Part = [what: Step[1], which: number];
type Curve = Spot[];
// A cut piece of rope, falling: each point also remembers where it was a step ago.
interface Loose {
  p: { x: number; y: number; ox: number; oy: number }[];
  pin: boolean;
  t: number;
  len?: number;
}
const Snapper = {
  id: 'snack' as const,
  name: 'Snack Snapper',
  theme: 'petals',
  level: 0,
  def: null! as SnackDef,
  sim: null! as SnackSim,
  eater: 0,
  tries: 0,
  demo: false, // Show me is on
  over: false,
  acc: 0,
  at: 0, // the next step of the plan, and the time since the one before
  since: 0,
  seen: 0,
  eaten: 0,
  newPart: [] as string[],
  path: [] as Curve, // the way the snack goes when the plan is followed
  bubble: null! as [x: number, y: number, way: number],
  trail: [] as [x: number, y: number, t: number][],
  loose: [] as Loose[],
  puffs: [] as number[],
  spin: [] as number[],
  boing: [] as number[],
  cutting: false,
  last: [0, 0] as Spot,
  start: [0, 0] as Spot,
  k: 1, // the size of the stage and where it sits
  ox: 0,
  oy: 0,
  open(level: number) {
    this.def = SNACK_LEVELS[level % SNACK_LEVELS.length];
    this.eater = App.found(level);
    this.tries = 0;
    this.demo = false;
    this.makePath();
    this.reset();
    const d = this.def;
    App.teach('snack', 'Swipe across the rope to cut it.', level === 0);
    const parts = (
      [
        ['gear2', d.ropes.some(r => r.gear), 'Tap the gear to wind its rope in or out.'],
        ['puff2', d.puff.length, 'Tap the bellows to puff the snack along.'],
        ['mush', d.mush.length, 'Mushrooms bounce the snack. No tap needed.']
      ] as [string, unknown, string][]
    ).filter(p => p[1] && !App.S.taught.includes(p[0]));
    this.newPart = parts.map(p => p[0]);
    if (parts.length) App.teach(parts[0][0], parts[0][2], true);
  },
  reset() {
    this.sim = new SnackSim(this.def);
    this.acc = 0;
    this.over = false;
    this.trail = [];
    this.loose = [];
    this.puffs = this.def.puff.map(() => 0);
    this.spin = this.def.ropes.map(() => 0);
    this.boing = this.def.mush.map(() => 0);
    this.seen = 0;
    this.eaten = 0;
    this.at = 0;
    this.since = 0;
    this.hud();
  },
  hud() {
    const n = this.sim.got.filter(Boolean).length;
    App.hud({
      level: this.level,
      info: '★ ' + n + '/3',
      bar: null,
      goals: [],
      buttons: [
        [
          'Restart',
          () => {
            Sound.undo();
            this.reset();
          },
          false
        ],
        [
          'Show me',
          () => {
            this.demo = !this.demo;
            App.say(this.demo ? 'Follow the red badge. It fills up as the moment comes.' : '', 4500);
          },
          false
        ]
      ]
    });
  },
  fit() {
    const { L, R, top, bottom } = Flat,
      W = R - L,
      h = bottom - top;
    this.k = Math.min((W - 8) / SNACK.W, h / SNACK.H);
    this.ox = L + (W - SNACK.W * this.k) / 2;
    this.oy = top + (h - SNACK.H * this.k) / 2;
  },
  makePath() {
    const s = new SnackSim({ ...this.def, stars: [] }),
      q = this.def.plan.slice().sort((a, b) => a[0] - b[0]);
    let i = 0,
      n = 0;
    this.path = [];
    while (!s.end && s.t < 9) {
      while (i < q.length && q[i][0] <= s.t) {
        s.act(q[i][1], q[i][2]);
        i++;
      }
      s.step();
      if (n++ % 7 === 0 && s.t > q[0][0]) this.path.push([s.x, s.y]);
    }
    const c = this.def.crit,
      spots = [
        [1, 74, 486],
        [-1, 74, 486],
        [1, 80, 520],
        [-1, 80, 520]
      ]
        .map(([w, dx, y]): [number, number, number] => [Math.max(50, Math.min(310, c[0] + w * dx)), y, w])
        .filter(q => Math.abs(q[0] - c[0]) > 62);
    this.bubble = spots
      .map((q): [number, [number, number, number]] => [
        Math.min(
          ...(this.path as number[][]).concat(this.def.stars, this.def.mush, this.def.puff).map(p => Math.hypot(p[0] - q[0], p[1] - q[1]))
        ),
        q
      ])
      .sort((a, b) => b[0] - a[0])[0][1];
  },
  world(x: number, y: number): Spot {
    return [(x - this.ox) / this.k, (y - this.oy) / this.k];
  },
  ropePts(r: { x: number; y: number; len: number }, x: number, y: number) {
    const d = Math.hypot(x - r.x, y - r.y),
      sag = d < r.len ? Math.sqrt(r.len * r.len - d * d) * 0.55 : 0,
      out: Curve = [];
    for (let i = 0; i <= 14; i++) {
      const t = i / 14;
      out.push([r.x + (x - r.x) * t, r.y + (y - r.y) * t + Math.sin(t * Math.PI) * sag]);
    }
    return out;
  },
  down(x: number, y: number) {
    if (this.over) return;
    const p = this.world(x, y);
    this.last = p;
    this.start = [x, y];
    this.trail = [[...p, Flat.t]];
    this.cutting = true;
  },
  move(x: number, y: number) {
    if (!this.cutting || this.over) return;
    const p = this.world(x, y),
      a = this.last;
    this.trail.push([...p, Flat.t]);
    if (Math.hypot(x - this.start[0], y - this.start[1]) < 9) return;
    this.last = p;
    this.sim.ropes.forEach((r, i) => {
      if (!r.on) return;
      const pts = this.ropePts(r, this.sim.x, this.sim.y);
      for (let j = 1; j < pts.length - 1; j++)
        if (cross(a, p, pts[j - 1], pts[j])) {
          this.cut(i, pts, j);
          break;
        }
    });
  },
  up(x: number, y: number) {
    this.cutting = false;
    if (this.over || Math.hypot(x - this.start[0], y - this.start[1]) > 14) return;
    const p = this.world(x, y),
      d = this.def;
    let best = null as Part | null,
      bd = 54;
    d.puff.forEach(([a, b, w], i) => {
      const q = Math.hypot(p[0] - a - w * 22, p[1] - b);
      if (q < bd) {
        bd = q;
        best = ['puff', i];
      }
    });
    d.ropes.forEach((r, i) => {
      if (!r.gear || !this.sim.ropes[i].on) return;
      const q = Math.hypot(p[0] - r.a[0], p[1] - r.a[1]);
      if (q < bd) {
        bd = q;
        best = ['gear', i];
      }
    });
    if (!best) return;
    this.sim.act(...best);
    this.did(...best);
    App.buzz(12);
    if (best[0] === 'puff') {
      this.puffs[best[1]] = 1;
      Sound.puff();
    } else {
      Sound.tick();
      this.spin[best[1]] = 1;
    }
  },
  cancel() {
    this.cutting = false;
  },
  cut(i: number, pts: Curve, j: number) {
    this.sim.act('cut', i);
    this.did('cut', i);
    Sound.cut();
    App.buzz(14);
    const at = pts[j];
    Flat.burst(this.ox + at[0] * this.k, this.oy + at[1] * this.k, 'star', 6, 130);
    for (const part of [pts.slice(0, j), pts.slice(j).reverse()])
      if (part.length > 1)
        this.loose.push({
          p: part.map(q => ({ x: q[0], y: q[1], ox: q[0], oy: q[1] })),
          pin: part[0][1] === pts[0][1] && part[0][0] === pts[0][0],
          t: 0
        });
  },
  // Keeps the place in the plan, so Show me can point at the next step and when to do it.
  did(k: Step[1], i: number) {
    const p = this.def.plan[this.at];
    if (p && p[1] === k && p[2] === i) {
      this.at++;
      this.since = 0;
    }
    this.newPart = this.newPart.filter(q => q !== k + '2');
  },
  rope(g: G2, pts: Curve, a = 1) {
    // three strands twisted together
    g.globalAlpha = a;
    g.lineCap = g.lineJoin = 'round';
    g.beginPath();
    pts.forEach(([x, y]) => g.lineTo(x, y));
    g.lineWidth = 11;
    g.strokeStyle = '#7d4d3d';
    g.stroke();
    g.lineWidth = 7.4;
    g.strokeStyle = '#f59bbf';
    g.stroke();
    g.lineCap = 'butt';
    let left = 3,
      n = 0;
    g.lineWidth = 5.2;
    for (let i = 1; i < pts.length; i++) {
      const [ax, ay] = pts[i - 1],
        [bx, by] = pts[i],
        d = Math.hypot(bx - ax, by - ay) || 1,
        tx = (bx - ax) / d,
        ty = (by - ay) / d;
      while (left < d) {
        const x = ax + tx * left,
          y = ay + ty * left;
        g.strokeStyle = ['#f59bbf', '#ffdf85', '#86cdf0'][n++ % 3];
        g.beginPath();
        g.moveTo(x - ty * -3.7 - tx * 3.4, y - tx * 3.7 - ty * 3.4);
        g.lineTo(x + ty * -3.7 + tx * 3.4, y + tx * 3.7 + ty * 3.4);
        g.stroke();
        left += 5.6;
      }
      left -= d;
    }
    g.lineCap = 'round';
    g.beginPath();
    pts.forEach(([x, y]) => g.lineTo(x - 1.6, y));
    g.lineWidth = 1.5;
    g.strokeStyle = '#ffffff80';
    g.stroke();
    g.globalAlpha = 1;
  },
  bun() {
    return Flat.sprite(
      'bun',
      84,
      96,
      g => {
        // a glossy rainbow bun with a curl of cream
        g.translate(42, 56);
        const R = 33,
          ink = '#7a4636',
          ball = () => {
            g.beginPath();
            g.ellipse(0, 0, R, R * 0.95, 0, 0, 7);
          };
        let q = g.createRadialGradient(-11, -13, 3, 0, 2, R * 1.12);
        q.addColorStop(0, '#ffe2a8');
        q.addColorStop(0.6, '#f4bd74');
        q.addColorStop(1, '#d98f4e');
        ball();
        g.fillStyle = q;
        g.fill();
        g.save();
        ball();
        g.clip();
        for (const [c, e, y] of [
          ['#f7a0c0', '#dd7ba3', -25],
          ['#9fe0da', '#6cbfbb', -10],
          ['#f7a0c0', '#dd7ba3', 17],
          ['#9fe0da', '#6cbfbb', 32]
        ] as [string, string, number][]) {
          const band = () => {
            g.beginPath();
            g.moveTo(-40, y + 13);
            g.bezierCurveTo(-14, y + 17, 12, y + 5, 40, y - 17);
          };
          band();
          g.lineWidth = 13;
          g.strokeStyle = e;
          g.stroke();
          g.translate(0, -1.4);
          band();
          g.lineWidth = 10.5;
          g.strokeStyle = c;
          g.stroke();
          g.translate(0, -2.6);
          band();
          g.lineWidth = 2.6;
          g.strokeStyle = '#ffffff8c';
          g.stroke();
          g.translate(0, 4);
        }
        q = g.createRadialGradient(-6, -8, R * 0.55, 0, 0, R * 1.05);
        q.addColorStop(0, '#8a3f2a00');
        q.addColorStop(1, '#8a3f2a66');
        g.fillStyle = q;
        g.fillRect(-40, -40, 80, 80);
        const S = rng(4);
        for (let i = 0; i < 12; i++) {
          const a = S() * 6.28,
            d = 12 + S() * 17;
          g.fillStyle = ['#fff', '#ffe27a', '#ff9db9'][i % 3];
          g.beginPath();
          g.arc(Math.cos(a) * d, Math.sin(a) * d - 2, 1.1, 0, 7);
          g.fill();
        }
        g.fillStyle = '#ffffffa8';
        g.beginPath();
        g.ellipse(-17, -14, 6.5, 3.6, -0.7, 0, 7);
        g.fill();
        g.restore();
        ball();
        g.lineWidth = 3;
        g.strokeStyle = ink;
        g.stroke();
        q = g.createLinearGradient(0, -54, 0, -24);
        q.addColorStop(0, '#ffffff');
        q.addColorStop(1, '#f3dccb');
        g.fillStyle = q;
        g.beginPath();
        g.moveTo(-17, -27);
        g.bezierCurveTo(-22, -39, -9, -42, -8, -41);
        g.bezierCurveTo(-9, -50, 2, -47, 6, -55);
        g.bezierCurveTo(11, -48, 6, -43, 9, -41);
        g.bezierCurveTo(19, -41, 21, -31, 16, -27);
        g.bezierCurveTo(8, -22, -8, -22, -17, -27);
        g.fill();
        g.lineWidth = 2.6;
        g.stroke();
        g.lineWidth = 1.8;
        g.strokeStyle = '#d9b7a4';
        g.beginPath();
        g.moveTo(-10, -32);
        g.quadraticCurveTo(0, -30, 9, -37);
        g.moveTo(-3, -41);
        g.quadraticCurveTo(3, -40, 5, -45);
        g.stroke();
        for (const x of [-11, 11]) {
          g.fillStyle = '#4a2720';
          g.beginPath();
          g.ellipse(x, 2, 4.2, 5.4, 0, 0, 7);
          g.fill();
          g.fillStyle = '#fff';
          g.beginPath();
          g.arc(x - 1.3, -0.2, 1.7, 0, 7);
          g.arc(x + 1.4, 4, 0.8, 0, 7);
          g.fill();
        }
        g.strokeStyle = '#4a2720';
        g.lineWidth = 2.2;
        g.beginPath();
        g.arc(-3, 8, 3, 0.1, Math.PI);
        g.stroke();
        g.beginPath();
        g.arc(3, 8, 3, 0, Math.PI - 0.1);
        g.stroke();
        g.fillStyle = '#ff8f9db8';
        for (const x of [-19, 19]) {
          g.beginPath();
          g.ellipse(x, 9.5, 5, 3.2, 0, 0, 7);
          g.fill();
        }
      },
      1.3
    );
  },
  plank(g: G2, x: number, y: number, w: number, h: number) {
    const q = g.createLinearGradient(x, 0, x + w, 0);
    q.addColorStop(0, '#edc592');
    q.addColorStop(1, '#d09c67');
    g.beginPath();
    g.roundRect(x, y, w, h, 7);
    g.fillStyle = q;
    g.fill();
    g.lineWidth = 3;
    g.strokeStyle = '#7d4d3d';
    g.stroke();
    g.strokeStyle = '#b9834f';
    g.lineWidth = 1.3;
    g.beginPath();
    if (h > w)
      for (const t of [0.32, 0.66]) {
        g.moveTo(x + w * t, y + 6);
        g.quadraticCurveTo(x + w * t + 3, y + h / 2, x + w * t, y + h - 6);
      }
    g.stroke();
    g.fillStyle = '#8d6248';
    if (h > w)
      for (const t of [0.17, 0.83]) {
        g.beginPath();
        g.arc(x + w / 2, y + h * t, 3.4, 0, 7);
        g.fill();
      }
  },
  // The stage: a shallow box with walls, a soft floor and little clouds on the back wall.
  stage() {
    return Flat.sprite('snackstage', 360, 620, g => {
      const fade = (c: string[], y0 = 0, y1 = 620) => {
        const q = g.createLinearGradient(0, y0, 0, y1);
        c.forEach((v, i) => q.addColorStop(i / (c.length - 1), v));
        return q;
      };
      g.beginPath();
      g.roundRect(5, 3, 350, 614, 26);
      g.save();
      g.clip();
      g.fillStyle = fade(['#f0b3a2', '#f3cfae', '#d3dfba', '#9dd3c1']);
      g.fillRect(0, 0, 360, 620);
      const T = 18,
        X = 25,
        B = 566;
      g.beginPath();
      g.moveTo(0, 620);
      g.lineTo(X, B);
      g.lineTo(360 - X, B);
      g.lineTo(360, 620);
      g.fillStyle = fade(['#a9dbca', '#c5eada'], B);
      g.fill();
      let q = g.createLinearGradient(0, 0, X, 0);
      q.addColorStop(0, '#7a3f2e00');
      q.addColorStop(1, '#7a3f2e24');
      g.fillStyle = q;
      g.fillRect(0, 0, X, B);
      q = g.createLinearGradient(360, 0, 360 - X, 0);
      q.addColorStop(0, '#7a3f2e00');
      q.addColorStop(1, '#7a3f2e24');
      g.fillStyle = q;
      g.fillRect(360 - X, 0, X, B);
      g.beginPath();
      g.roundRect(X, T, 360 - 2 * X, B - T, [16, 16, 5, 5]);
      g.fillStyle = fade(['#fbd0c2', '#fde3c9', '#fdf1d3', '#dff0d6', '#c0e8d9'], T, B);
      g.fill();
      g.clip();
      q = g.createLinearGradient(0, T, 0, T + 46);
      q.addColorStop(0, '#8a3f2a2e');
      q.addColorStop(1, '#8a3f2a00');
      g.fillStyle = q;
      g.fillRect(0, T, 360, 46);
      q = g.createLinearGradient(0, B - 40, 0, B);
      q.addColorStop(0, '#2f7a6500');
      q.addColorStop(1, '#2f7a6526');
      g.fillStyle = q;
      g.fillRect(0, B - 40, 360, 40);
      g.restore();
      g.lineWidth = 5;
      g.strokeStyle = '#fdf3df';
      g.beginPath();
      g.roundRect(5, 3, 350, 614, 26);
      g.stroke();
    });
  },
  cushion() {
    return Flat.sprite('cushion', 170, 62, g => {
      // a patchwork pillow with stitches
      g.translate(85, 30);
      const ink = '#8a5a48',
        shape = () => {
          g.beginPath();
          g.moveTo(-74, -8);
          g.bezierCurveTo(-80, -20, -66, -20, -58, -17);
          g.quadraticCurveTo(0, -25, 58, -17);
          g.bezierCurveTo(66, -20, 80, -20, 74, -8);
          g.quadraticCurveTo(70, 4, 78, 15);
          g.bezierCurveTo(82, 26, 68, 26, 58, 22);
          g.quadraticCurveTo(0, 30, -58, 22);
          g.bezierCurveTo(-68, 26, -82, 26, -78, 15);
          g.quadraticCurveTo(-70, 4, -74, -8);
          g.closePath();
        };
      g.fillStyle = '#4a7a6a30';
      g.beginPath();
      g.ellipse(0, 24, 80, 8, 0, 0, 7);
      g.fill();
      g.save();
      shape();
      g.clip();
      ['#f9bcc8', '#bfe0f3', '#fde6a8', '#d0c0f2', '#c3ebcc'].forEach((c, i) => {
        g.fillStyle = c;
        g.beginPath();
        g.moveTo(-84 + i * 33.6, -30);
        g.lineTo(-84 + (i + 1) * 33.6, -30);
        g.lineTo(-84 + (i + 1) * 33.6, 32);
        g.lineTo(-84 + i * 33.6, 32);
        g.fill();
        const q = g.createLinearGradient(-84 + i * 33.6, 0, -84 + (i + 1) * 33.6, 0);
        q.addColorStop(0, '#7a4a5a30');
        q.addColorStop(0.3, '#ffffff30');
        q.addColorStop(0.7, '#ffffff10');
        q.addColorStop(1, '#7a4a5a30');
        g.fillStyle = q;
        g.fillRect(-84 + i * 33.6, -30, 33.6, 62);
      });
      let q = g.createLinearGradient(0, -22, 0, 28);
      q.addColorStop(0, '#ffffff66');
      q.addColorStop(0.45, '#ffffff00');
      q.addColorStop(1, '#6a3a4a3d');
      g.fillStyle = q;
      g.fillRect(-85, -30, 170, 62);
      g.setLineDash([4, 3.5]);
      g.lineWidth = 1.7;
      g.strokeStyle = '#ffffffd0';
      for (let i = 1; i < 5; i++) {
        g.beginPath();
        g.moveTo(-84 + i * 33.6, -24);
        g.quadraticCurveTo(-84 + i * 33.6 + (i - 2.5) * 3, 2, -84 + i * 33.6, 28);
        g.stroke();
      }
      g.setLineDash([]);
      g.restore();
      shape();
      g.lineWidth = 3;
      g.strokeStyle = ink;
      g.stroke();
    });
  },
  // A pointing glove: k is 'tap' or 'swipe'. The fingertip is at (0, 0).
  hand(g: G2, x: number, y: number, s = 1, tilt = -0.35) {
    g.save();
    g.translate(x, y);
    g.rotate(tilt);
    g.scale(s, s);
    g.beginPath();
    g.moveTo(-4.5, 5);
    g.arc(0, 4.5, 4.5, Math.PI, 0);
    g.lineTo(4.5, 17);
    g.bezierCurveTo(8, 14, 12, 15, 12.5, 18);
    g.bezierCurveTo(16, 16.5, 19, 18, 19, 21);
    g.bezierCurveTo(23, 21, 24, 23, 24, 26);
    g.bezierCurveTo(24, 36, 20, 42, 10, 42);
    g.bezierCurveTo(0, 42, -4, 38, -7, 32);
    g.lineTo(-12, 24);
    g.bezierCurveTo(-14, 20, -9, 17, -6.5, 20);
    g.lineTo(-4.5, 23);
    g.closePath();
    g.lineWidth = 3;
    g.lineJoin = 'round';
    g.strokeStyle = '#7d4d3d';
    g.stroke();
    g.fillStyle = '#fffaf0';
    g.fill();
    g.restore();
  },
  spot(k: Step[1], i: number): Spot {
    const d = this.def,
      s = this.sim;
    return k === 'puff'
      ? [d.puff[i][0] + d.puff[i][2] * 20, d.puff[i][1]]
      : k === 'gear'
        ? d.ropes[i].a
        : [s.ropes[i].x * 0.6 + s.x * 0.4, s.ropes[i].y * 0.6 + s.y * 0.4];
  },
  // Shows what to do at each step: a badge with its order, and for the next one a moving hand and a ring that fills until it is time.
  hints(g: G2) {
    const plan = this.def.plan;
    for (let n = plan.length - 1; n >= this.at; n--) {
      const [t, k, i] = plan[n];
      if (k !== 'puff' && !this.sim.ropes[i].on) continue;
      const [x, y] = this.spot(k, i),
        now = n === this.at,
        side = x > 250 ? -1 : 1,
        bx = x + (k === 'cut' ? 0 : side * 26),
        by = y - (k === 'cut' ? 0 : 34) + (k === 'puff' ? plan.slice(0, n).filter(q => q[1] === 'puff' && q[2] === i).length * 28 : 0),
        wait = n ? t - plan[n - 1][0] : 0,
        full = !wait ? 1 : Math.min(1, this.since / wait),
        go = now && full >= 0.93;
      if (now) {
        const u = (Flat.t * 1.3) % 1;
        if (k === 'cut') {
          const r = this.sim.ropes[i],
            a = Math.atan2(this.sim.y - r.y, this.sim.x - r.x) + Math.PI / 2,
            e = (Math.min(1, u * 1.5) - 0.5) * 84,
            cx = Math.cos(a),
            cy = Math.sin(a),
            f = cx < 0 ? -1 : 1;
          g.lineCap = 'round';
          g.lineWidth = 5;
          g.setLineDash([2, 10]);
          g.strokeStyle = '#fff';
          g.beginPath();
          g.moveTo(x - cx * 44, y - cy * 44);
          g.lineTo(x + cx * 44, y + cy * 44);
          g.stroke();
          g.setLineDash([]);
          if (go) this.hand(g, x + cx * e * f, y + cy * e * f + 4, 0.95);
        } else if (go) this.hand(g, x + 2, y + 3 + Math.abs(Math.sin(Flat.t * 5)) * 8, 1);
      }
      g.globalAlpha = now ? 1 : 0.55;
      g.beginPath();
      g.arc(bx, by, go ? 17 + Math.sin(Flat.t * 8) * 1.5 : 15, 0, 7);
      g.fillStyle = now ? '#e9644b' : '#a5705a';
      g.fill();
      g.lineWidth = 3.5;
      g.strokeStyle = '#ffffff';
      if (now && wait) {
        g.globalAlpha = 0.35;
        g.stroke();
        g.globalAlpha = 1;
        g.beginPath();
        g.arc(bx, by, 17, -Math.PI / 2, -Math.PI / 2 + full * 6.283);
      }
      g.stroke();
      g.fillStyle = '#fff';
      g.font = '700 17px Fredoka, sans-serif';
      g.textAlign = 'center';
      g.fillText(String(n + 1), bx, by + 6);
      if (now) {
        const word = k === 'cut' ? 'Swipe' : 'Tap',
          w = k === 'cut' ? 62 : 46,
          lx = Math.max(38, Math.min(322 - w, bx + (bx > 230 ? -20 - w : 20))),
          ly = by;
        g.beginPath();
        g.roundRect(lx, ly - 14, w, 28, 14);
        g.fillStyle = go ? '#fff3c4' : '#fffaf0';
        g.fill();
        g.lineWidth = 2.5;
        g.strokeStyle = '#e9644b';
        g.stroke();
        g.fillStyle = '#6a4331';
        g.font = '700 16px Fredoka, sans-serif';
        g.fillText(word, lx + w / 2, ly + 5.5);
      }
      g.globalAlpha = 1;
    }
  },
  frame(g: G2, dt: number) {
    const s = this.sim,
      d = this.def;
    if (!this.over) {
      this.acc += Math.min(dt, 0.05) * SNACK.PACE;
      if (this.at) this.since += dt * SNACK.PACE;
      while (this.acc > SNACK.STEP && !s.end) {
        this.acc -= SNACK.STEP;
        s.step();
        if (s.boing >= 0) {
          this.boing[s.boing] = 1;
          s.boing = -1;
          Sound.boing();
          App.buzz(15);
        }
      }
      const n = s.got.filter(Boolean).length;
      if (n > this.seen) {
        this.seen = n;
        Sound.chime(n);
        App.buzz(15);
        Flat.burst(this.ox + s.x * this.k, this.oy + s.y * this.k, 'star', 9);
        this.hud();
      }
      if (s.end) this.finish();
    }
    g.save();
    g.translate(this.ox, this.oy);
    g.scale(this.k, this.k);
    g.drawImage(this.stage(), 0, 0, 360, 620);
    g.save();
    g.beginPath();
    g.rect(25, 18, 310, 548);
    g.clip();
    g.globalAlpha = 0.75;
    for (const [x, y, z, v] of [
      [60, 120, 0.36, 5],
      [250, 235, 0.42, 7],
      [120, 400, 0.36, 4],
      [290, 480, 0.32, 6]
    ]) {
      const c = Flat.sprite('puffcloud', 240, 110, Sky.art.cloud[2]);
      g.drawImage(c, ((x + Flat.t * v + 120) % 480) - 120, y, 240 * z, 110 * z);
    }
    g.globalAlpha = 1;
    g.restore();
    if (this.demo && this.path) {
      g.setLineDash([9, 9]);
      g.lineWidth = 4;
      g.strokeStyle = '#b98a6acc';
      g.beginPath();
      this.path.forEach(p => g.lineTo(p[0], p[1]));
      g.stroke();
      g.setLineDash([]);
    }
    d.puff.forEach(([x, y, w], i) => {
      this.puffs[i] = Math.max(0, this.puffs[i] - dt * 1.7);
      const p = this.puffs[i],
        z = 1 - Math.sin(p * Math.PI) * 0.45;
      g.save();
      g.translate(x, y);
      g.scale(w, 1);
      this.plank(g, -22, -42, 21, 84);
      g.lineWidth = 2.6;
      g.strokeStyle = '#7d4d3d';
      g.beginPath();
      g.roundRect(-3, -29, 8, 58, 4);
      g.fillStyle = '#8fb0cc';
      g.fill();
      g.stroke();
      for (let j = 0; j < 4; j++) {
        g.beginPath();
        g.ellipse(10 + j * 9.5 * z, 0, 8.5, 28 - j * 1.4, 0, 0, 7);
        const q = g.createLinearGradient(0, -28, 0, 28);
        q.addColorStop(0, '#ffd9c3');
        q.addColorStop(0.45, '#f7ae90');
        q.addColorStop(1, '#d9805f');
        g.fillStyle = q;
        g.fill();
        g.stroke();
      }
      g.beginPath();
      g.roundRect(40 * z + 5, -10, 18, 20, 5);
      {
        const q = g.createLinearGradient(0, -10, 0, 10);
        q.addColorStop(0, '#bcd3e6');
        q.addColorStop(1, '#6f95b8');
        g.fillStyle = q;
      }
      g.fill();
      g.stroke();
      g.beginPath();
      g.ellipse(40 * z + 22, 0, 3, 7, 0, 0, 7);
      g.fillStyle = '#4f6f8f';
      g.fill();
      if (p > 0) {
        g.globalAlpha = Math.min(0.95, p * 1.8);
        g.fillStyle = '#ffffff';
        const a = 66 + (1 - p) * 130;
        for (const [u, v, r] of [
          [0, 0, 17],
          [20, -8, 15],
          [22, 9, 14],
          [-20, 2, 9],
          [40, 2, 12]
        ]) {
          g.beginPath();
          g.arc(a + u, v, r * (1.2 - p * 0.4), 0, 7);
          g.fill();
        }
        g.globalAlpha = 1;
      }
      g.restore();
    });
    d.mush.forEach(([x, y], i) => {
      this.boing[i] = Math.max(0, this.boing[i] - dt * 2.4);
      const b = this.boing[i],
        z = 1 + Math.sin(b * 20) * b * 0.22;
      g.lineWidth = 3;
      g.strokeStyle = '#7d8894';
      g.beginPath();
      for (let j = 0; j <= 20; j++) g.lineTo(x + Math.sin(j * 1.6) * 9, y + 14 + j * 1.6);
      g.stroke();
      g.beginPath();
      g.roundRect(x - 24, y + 45, 48, 11, 5);
      g.fillStyle = '#dcae7e';
      g.fill();
      g.strokeStyle = '#8a5a48';
      g.stroke();
      g.save();
      g.translate(x, y);
      g.scale(z, 2 - z);
      g.beginPath();
      g.arc(0, 0, 27, Math.PI, 0);
      g.quadraticCurveTo(27, 17, 0, 17);
      g.quadraticCurveTo(-27, 17, -27, 0);
      g.fillStyle = '#f0785e';
      g.fill();
      g.stroke();
      g.fillStyle = '#fff3e2';
      for (const [a, c, r] of [
        [-11, -10, 6],
        [9, -14, 5],
        [14, 1, 4],
        [-3, 4, 4.5]
      ]) {
        g.beginPath();
        g.arc(a, c, r, 0, 7);
        g.fill();
      }
      g.restore();
    });
    const cr = d.crit,
      im = App.body(this.eater, true),
      hungry = s.end ? 0 : Math.max(0, 1 - Math.hypot(s.x - cr[0], s.y - cr[1]) / 260),
      eat = this.eaten,
      hopY = Math.abs(Math.sin(Flat.t * (3 + hungry * 6))) * (2 + hungry * 7) + (eat ? Math.abs(Math.sin(eat * 12)) * 12 : 0);
    g.drawImage(this.cushion(), Math.max(92, Math.min(268, cr[0])) - 80, 556, 160, 58);
    g.drawImage(im, cr[0] - 74, 452 - hopY, 148, 148);
    d.stars.forEach(([x, y], i) => {
      if (s.got[i]) return;
      const w = 1 + Math.sin(Flat.t * 3 + i * 2) * 0.06;
      g.fillStyle = '#fff3a866';
      g.beginPath();
      g.arc(x, y, 25 * w, 0, 7);
      g.fill();
      Flat.star(g, x, y, 14 * w);
    });
    if (!s.end) {
      const [bx, by, w] = this.bubble,
        z = 1 + Math.sin(Flat.t * 2.4) * 0.03;
      g.save();
      g.translate(bx, by);
      g.scale(z, z);
      g.lineWidth = 2.5;
      g.strokeStyle = '#7d4d3d';
      g.fillStyle = '#fffaf0';
      g.beginPath();
      g.moveTo(-w * 13, 11);
      g.quadraticCurveTo(-w * 17, 21, -w * 25, 24);
      g.quadraticCurveTo(-w * 9, 26, -w * 3, 16);
      g.closePath();
      g.stroke();
      g.fill();
      g.beginPath();
      g.ellipse(0, 0, 22, 18, 0, 0, 7);
      g.stroke();
      g.fill();
      g.beginPath();
      g.moveTo(-w * 12, 10);
      g.lineTo(-w * 4, 15);
      g.lineTo(-w * 13, 18);
      g.fill();
      g.drawImage(this.bun(), -13, -17, 26, 30);
      g.restore();
    }
    const ring = (x: number, y: number, r: number, fresh: boolean) => {
      const u = (Flat.t * 0.8) % 1;
      g.lineWidth = 3;
      g.globalAlpha = (1 - u) * (fresh ? 0.95 : 0.55);
      g.strokeStyle = '#fffbe0';
      g.beginPath();
      g.arc(x, y, r + u * (fresh ? 18 : 10), 0, 7);
      g.stroke();
      g.globalAlpha = 1;
    }; // parts that answer to a tap send out soft rings
    if (!s.end) {
      d.puff.forEach((q, i) => ring(q[0] + q[2] * 20, q[1], 32, this.newPart.includes('puff2')));
      d.ropes.forEach((r, i) => {
        if (r.gear && s.ropes[i].on) ring(r.a[0], r.a[1], 29, this.newPart.includes('gear2'));
      });
    }
    d.ropes.forEach((r, i) => {
      const [x, y] = r.a,
        q = s.ropes[i];
      if (r.gear) {
        if (q.to !== q.len && q.on) this.spin[i] += dt * 4 * (q.to < q.len ? 1 : -1);
        g.save();
        g.translate(x, y);
        g.rotate(this.spin[i]);
        g.beginPath();
        for (let j = 0; j < 40; j++) {
          const a = (j / 40) * 6.283,
            z = j % 5 < 3 ? 27 : 20;
          g.lineTo(Math.cos(a) * z, Math.sin(a) * z);
        }
        g.closePath();
        g.fillStyle = '#eec48f';
        g.fill();
        g.lineWidth = 3;
        g.strokeStyle = '#8a5a48';
        g.stroke();
        g.restore();
      } else {
        g.beginPath();
        g.arc(x, y, 19, 0, 7);
        const w = g.createRadialGradient(x - 6, y - 7, 2, x, y, 20);
        w.addColorStop(0, '#dcae7e');
        w.addColorStop(1, '#a87349');
        g.fillStyle = w;
        g.fill();
        g.lineWidth = 3;
        g.strokeStyle = '#8a5a48';
        g.stroke();
      }
      g.beginPath();
      g.arc(x, y, 11, 0, 7);
      g.fillStyle = r.gear ? '#9db4c8' : '#eec48f';
      g.fill();
      g.lineWidth = 3;
      g.strokeStyle = '#8a5a48';
      g.stroke();
    });
    s.ropes.forEach(r => {
      if (r.on) this.rope(g, this.ropePts(r, s.x, s.y));
    });
    for (const l of this.loose) {
      l.t += dt;
      l.p.forEach((q, i) => {
        if (l.pin && i === 0) return;
        const vx = (q.x - q.ox) * 0.985,
          vy = (q.y - q.oy) * 0.985;
        q.ox = q.x;
        q.oy = q.y;
        q.x += vx;
        q.y += vy + 900 * dt * dt;
      });
      if (!l.pin && !s.end) {
        l.p[0].x = s.x;
        l.p[0].y = s.y;
      }
      l.len = l.len || Math.hypot(l.p[1].x - l.p[0].x, l.p[1].y - l.p[0].y);
      for (let n = 0; n < 5; n++)
        for (let i = 1; i < l.p.length; i++) {
          const a = l.p[i - 1],
            b = l.p[i],
            dx = b.x - a.x,
            dy = b.y - a.y,
            z = Math.hypot(dx, dy) || 1,
            f = (z - l.len) / z,
            w = i === 1 ? 1 : 0.5;
          b.x -= dx * f * w;
          b.y -= dy * f * w;
          if (i > 1) {
            a.x += dx * f * 0.5;
            a.y += dy * f * 0.5;
          }
        }
      this.rope(
        g,
        l.p.map((q): Spot => [q.x, q.y]),
        Math.max(0, 1 - Math.max(0, l.t - 0.5))
      );
    }
    this.loose = this.loose.filter(l => l.t < 1.5);
    s.ropes.forEach((r, i) => {
      if (!r.on) return;
      const [x, y] = d.ropes[i].a;
      g.beginPath();
      g.arc(x, y - 2, 9, 0, 7);
      const w = g.createRadialGradient(x - 3, y - 6, 1, x, y - 2, 10);
      w.addColorStop(0, d.ropes[i].gear ? '#dbe7f1' : '#ffe3b5');
      w.addColorStop(1, d.ropes[i].gear ? '#86a3bd' : '#d9a267');
      g.fillStyle = w;
      g.fill();
      g.lineWidth = 2.6;
      g.strokeStyle = '#7d4d3d';
      g.stroke();
    });
    if (!s.end) {
      const sway = Math.max(-0.5, Math.min(0.5, s.vx * 0.0012));
      g.save();
      g.translate(s.x, s.y);
      g.rotate(sway);
      g.drawImage(this.bun(), -37, -49, 74, 84.6);
      g.restore();
    }
    if (!s.end && !this.demo && this.newPart.length && !this.at) {
      const q: Part | null = this.newPart.includes('gear2')
        ? ['gear', d.ropes.findIndex(r => r.gear)]
        : this.newPart.includes('puff2')
          ? ['puff', 0]
          : null;
      if (q) {
        const [x, y] = this.spot(...q);
        this.hand(g, x + 2, y + 3 + Math.abs(Math.sin(Flat.t * 4)) * 9, 1.05);
      }
    }
    if (this.demo && !this.over) this.hints(g);
    this.trail = this.trail.filter(p => Flat.t - p[2] < 0.16);
    if (this.trail.length > 1)
      for (let i = 1; i < this.trail.length; i++) {
        g.lineWidth = (11 * i) / this.trail.length;
        g.strokeStyle = '#ffffffd8';
        g.beginPath();
        g.moveTo(this.trail[i - 1][0], this.trail[i - 1][1]);
        g.lineTo(this.trail[i][0], this.trail[i][1]);
        g.stroke();
      }
    if (eat) this.eaten += dt;
    g.restore();
  },
  finish() {
    this.over = true;
    const n = this.sim.got.filter(Boolean).length;
    if (this.sim.end === 'fed') {
      this.eaten = 0.01;
      const [x, y] = this.def.crit;
      Sound.eat();
      App.buzz([20, 40, 20]);
      Flat.burst(this.ox + x * this.k, this.oy + y * this.k, 'heart', 9, 190);
      Flat.words('Yum!', this.ox + x * this.k, this.oy + (y - 90) * this.k);
      Flat.later(1000, () =>
        App.win('snack', this.level, n, n === 3 ? 'Every last crumb!' : 'Fed and happy. There were more stars to catch.')
      );
    } else {
      Sound.undo();
      this.tries++;
      if (this.tries === 3) App.say('Stuck? Tap Show me for the path.', 4000);
      Flat.later(450, () => this.reset());
    }
  }
};
Modes.snack = Snapper;
function cross(a: Spot, b: Spot, c: Spot, d: Spot) {
  const o = (p: Spot, q: Spot, r: Spot) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
  return (
    o(a, b, c) * o(a, b, d) <= 0 &&
    o(c, d, a) * o(c, d, b) <= 0 &&
    Math.max(a[0], b[0]) + 1 >= Math.min(c[0], d[0]) &&
    Math.max(c[0], d[0]) + 1 >= Math.min(a[0], b[0]) &&
    Math.max(a[1], b[1]) + 1 >= Math.min(c[1], d[1]) &&
    Math.max(c[1], d[1]) + 1 >= Math.min(a[1], b[1])
  );
}
