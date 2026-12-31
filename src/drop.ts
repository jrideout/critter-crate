// Critter Drop. Bedtime: drop sleepy critters into the crate. Two alike snuggle into one bigger friend. No clock, just don't overfill it.
import { rng } from './rules';
import { Daily } from './daily';
import { Sound } from './sound';
import { Modes, Flat, type G2 } from './play2d';
import { App } from './app';
import { BALLS, BOX, DropSim, STEPS, type Merge } from './dropsim';
import { DAY, isDay } from './save';

export { BALLS, BOX, DropSim, STEPS };
type Goal = [text: string, met: (s: DropSim) => boolean, bonus: number, animal: number | undefined];
const Drop = {
  id: 'drop' as const,
  name: 'Critter Drop',
  theme: 'clouds',
  level: 0,
  S: null! as DropSim,
  goals: [] as Goal[],
  done: [] as boolean[],
  x: 150, // where the next one hangs
  aim: false,
  wait: 0,
  acc: 0,
  over: false,
  saved: false,
  ghosts: [] as { x: number; y: number; r: number; t: number }[],
  stars: 0,
  best: 0,
  daily: false,
  dayId: 0,
  dayKey: '',
  dailyBest: 0,
  k: 1, // the size of the crate and where it sits
  ox: 0,
  oy: 0,
  rise: 0,
  evoY: 0,
  open(level = 0) {
    this.daily = isDay(level);
    this.dayId = this.daily ? level : 0;
    this.dayKey = this.daily ? String(level) : '';
    const seed = this.daily ? Math.imul(level, 2654435761) >>> 0 : (Math.random() * 1e9) | 0;
    this.S = new DropSim(seed);
    const R = this.daily ? rng(level * 97 + 13) : Math.random;
    Object.assign(this, {
      x: 150,
      aim: false,
      wait: 0,
      acc: 0,
      over: false,
      saved: false,
      ghosts: [],
      stars: 0,
      best: App.best(),
      dailyBest: this.daily ? App.dailyDropBest(this.dayKey) : 0
    });
    this.goals = [
      ['Make a fox', s => s.big >= 5, 5, 0],
      [R() < 0.5 ? 'Make a red panda' : 'Chain of 4', null!, 8, undefined],
      ['Make a bear', s => s.big >= 7, 12, 9]
    ];
    if (this.goals[1][0] === 'Make a red panda') {
      this.goals[1][1] = s => s.big >= 6;
      this.goals[1][3] = 3;
    } else this.goals[1][1] = s => s.chain >= 4;
    this.done = [false, false, false];
    App.teach(
      this.daily ? 'drop-daily' : 'drop',
      this.daily ? 'Daily Drop: everyone gets the exact same critters today!' : 'Slide, let go, and match two alike.',
      this.daily || !this.best
    );
    this.hud();
  },
  hud() {
    const S = this.S;
    App.hud({
      level: null,
      title: (this.daily ? 'Daily · ' : 'Score ') + S.score,
      info: 'Next',
      pic: App.round(BALLS[S.next][1]),
      picSize: 1 + S.next * 0.06,
      bar: Math.min(1, S.score / STEPS[2]),
      marks: STEPS.map(s => s / STEPS[2]),
      lost: 0,
      goals: this.goals.map((q, i) => [
        q[3] === undefined ? this.chainPic() : App.round(q[3]),
        q[3] === undefined ? '×4' : '',
        this.done[i],
        q[0]
      ]),
      ticks: true,
      buttons: [[this.daily ? 'Free Drop' : 'Daily Drop', () => App.play('drop', this.daily ? 0 : DAY()), false]]
    });
  },
  chainPic() {
    return Flat.sprite('chain', 66, 66, g => {
      for (const [x, y, s] of [
        [20, 40, 13],
        [46, 42, 13],
        [33, 22, 15]
      ]) {
        g.fillStyle = '#ff7f95';
        g.strokeStyle = '#b8485e';
        g.lineWidth = 3;
        g.beginPath();
        g.moveTo(x, y + s);
        g.bezierCurveTo(x - s * 1.8, y - s * 0.3, x - s * 0.8, y - s * 1.4, x, y - s * 0.4);
        g.bezierCurveTo(x + s * 0.8, y - s * 1.4, x + s * 1.8, y - s * 0.3, x, y + s);
        g.stroke();
        g.fill();
      }
    });
  },
  fit() {
    const { L, R, top, bottom, wide } = Flat,
      W = R - L,
      h = bottom - top,
      evoH = wide ? 34 : 44,
      up = (this.rise = wide ? 70 : 88);
    this.k = Math.min((W - 14) / (BOX.W + 44), (h - 40 * (wide ? 0.8 : 1) - evoH) / (BOX.H + up));
    this.ox = L + (W - BOX.W * this.k) / 2;
    this.oy = top + up * this.k + Math.max(0, (h - 40 - evoH - (BOX.H + up) * this.k) * 0.55);
    this.evoY = this.oy + (BOX.H + 36) * this.k + evoH * 0.58;
  },
  // The open wooden crate: back boards, side walls and a floor that lean inward, and a sturdy front frame.
  crate() {
    return Flat.sprite(
      'crate' + Math.round(this.k * 100),
      BOX.W + 48,
      BOX.H + 88,
      g => {
        g.translate(24, 40);
        const W = BOX.W,
          H = BOX.H,
          D = 20,
          poly = (c: string | CanvasGradient, p: [number, number][], edge?: string) => {
            g.beginPath();
            p.forEach(q => g.lineTo(...q));
            g.closePath();
            g.fillStyle = c;
            g.fill();
            if (edge) {
              g.lineWidth = 3;
              g.strokeStyle = edge;
              g.stroke();
            }
          },
          ink = '#6a4331',
          R = rng(5),
          grain = (x: number, y: number, w: number, h: number, n: number, c: string) => {
            g.save();
            g.beginPath();
            g.rect(x, y, w, h);
            g.clip();
            g.strokeStyle = c;
            g.lineWidth = 1.4;
            for (let i = 0; i < n; i++) {
              const a = x + R() * w,
                b = y + R() * h,
                l = 24 + R() * 60;
              g.beginPath();
              if (w > h) {
                g.moveTo(a, b);
                g.quadraticCurveTo(a + l / 2, b + 3 * (R() - 0.5), a + l, b);
              } else {
                g.moveTo(a, b);
                g.quadraticCurveTo(a + 2 * (R() - 0.5), b + l / 2, a, b + l);
              }
              g.stroke();
            }
            g.restore();
          };
        for (let i = 0; i < 6; i++) {
          const y = -26 + (i * (H + 26 - D)) / 6,
            h = (H + 26 - D) / 6;
          g.fillStyle = ['#e9c08c', '#e3b880', '#ecc593'][i % 3];
          g.fillRect(D, y, W - D * 2, h);
          g.fillStyle = '#c4925c';
          g.fillRect(D, y + h - 2.5, W - D * 2, 2.5);
          g.fillStyle = '#ffffff30';
          g.fillRect(D, y, W - D * 2, 2);
        }
        grain(D, -26, W - D * 2, H + 6, 42, '#cf9f6a');
        const wall = (a: number, b: number) => {
          const q = g.createLinearGradient(a, 0, b, 0);
          q.addColorStop(0, '#c98f59');
          q.addColorStop(1, '#b57c49');
          return q;
        };
        poly(
          wall(0, D),
          [
            [0, -10],
            [D, -26],
            [D, H - D],
            [0, H]
          ],
          '#8a5a3c'
        );
        poly(
          wall(W, W - D),
          [
            [W, -10],
            [W - D, -26],
            [W - D, H - D],
            [W, H]
          ],
          '#8a5a3c'
        );
        poly(
          '#d9a56d',
          [
            [0, H],
            [D, H - D],
            [W - D, H - D],
            [W, H]
          ],
          '#8a5a3c'
        );
        for (const y of [70, 150, 230, 310]) {
          g.strokeStyle = '#9b6a3f';
          g.lineWidth = 2;
          g.beginPath();
          g.moveTo(0, y);
          g.lineTo(D, y - 10);
          g.moveTo(W, y);
          g.lineTo(W - D, y - 10);
          g.stroke();
        }
        let q = g.createLinearGradient(0, -26, 0, 90);
        q.addColorStop(0, '#5a341f55');
        q.addColorStop(1, '#5a341f00');
        g.fillStyle = q;
        g.fillRect(D, -26, W - D * 2, 116);
        q = g.createLinearGradient(0, H - 90, 0, H - D);
        q.addColorStop(0, '#5a341f00');
        q.addColorStop(1, '#5a341f38');
        g.fillStyle = q;
        g.fillRect(D, H - 90, W - D * 2, 90 - D);
        poly(
          '#d6a26a',
          [
            [D - 4, -34],
            [W - D + 4, -34],
            [W - D + 4, -26],
            [D - 4, -26]
          ],
          ink
        );
        const board = (x: number, y: number, w: number, h: number) => {
          const q = w > h ? g.createLinearGradient(0, y, 0, y + h) : g.createLinearGradient(x, 0, x + w, 0);
          q.addColorStop(0, '#dca873');
          q.addColorStop(1, '#bd8450');
          g.fillStyle = q;
          g.beginPath();
          g.roundRect(x, y, w, h, 5);
          g.fill();
          grain(x + 2, y + 2, w - 4, h - 4, 9, '#a9713f');
          g.lineWidth = 3;
          g.strokeStyle = ink;
          g.beginPath();
          g.roundRect(x, y, w, h, 5);
          g.stroke();
        };
        board(-17, -16, 17, H + 52);
        board(W, -16, 17, H + 52);
        board(-21, H, W + 42, 36);
        g.fillStyle = '#f3d9ae';
        g.beginPath();
        g.roundRect(W / 2 - 52, H + 6, 104, 24, 9);
        g.fill();
        g.lineWidth = 2;
        g.strokeStyle = '#8a5a3c';
        g.stroke();
        g.fillStyle = '#7a4a2e';
        for (const x of [-10, W + 10])
          for (const y of [H + 10, H + 26]) {
            g.beginPath();
            g.arc(x, y, 2.6, 0, 7);
            g.fill();
          }
      },
      this.k
    );
  },
  ball(k: number, r: number) {
    const i = BALLS[k][1];
    return Flat.sprite(
      'ball' + k + Math.round(r * this.k),
      r * 4.1,
      r * 4.1,
      (g, w) => {
        const s = (r * 2.36) / 0.6;
        g.drawImage(App.round(i, s * Math.max(2, Flat.k) * this.k), w / 2 - s / 2, w / 2 - s / 2, s, s);
      },
      this.k
    );
  }, // a head puffed up into a ball, so the outline is exactly what bumps
  frame(g: G2, dt: number) {
    const S = this.S,
      k = this.k;
    this.wait = Math.max(0, this.wait - dt);
    if (!this.over) {
      this.acc += Math.min(dt, 0.05);
      while (this.acc > 1 / 120 && !S.end) {
        this.acc -= 1 / 120;
        for (const e of S.step(1 / 120)) this.merged(e);
      }
      if (S.end) this.finish();
    }
    g.save();
    g.translate(this.ox, this.oy);
    g.scale(k, k);
    const B = BOX;
    g.drawImage(this.crate(), -24, -40, B.W + 48, B.H + 88);
    g.font = '600 15px Fredoka, sans-serif';
    g.textAlign = 'center';
    g.fillStyle = '#7a4a2e';
    g.fillText(this.daily ? 'Daily ' + Math.max(this.dailyBest, S.score) : 'Best ' + Math.max(this.best, S.score), B.W / 2, B.H + 23);
    const hot = Math.min(1, S.hot / 1.2),
      near = S.top! < 75;
    if (near) {
      g.setLineDash([10, 9]);
      g.lineWidth = 4;
      g.strokeStyle = hot > 0.1 ? `rgba(229,70,60,${0.55 + Math.sin(Flat.t * 9) * 0.4})` : '#ffffffb0';
      g.beginPath();
      g.moveTo(4, B.LINE);
      g.lineTo(B.W - 4, B.LINE);
      g.stroke();
      g.setLineDash([]);
    }
    if (!this.over && !this.wait) {
      const r = BALLS[S.now][2],
        x = Math.max(r, Math.min(B.W - r, this.x));
      g.setLineDash([5, 9]);
      g.lineWidth = 3;
      g.strokeStyle = '#ffffffc0';
      g.beginPath();
      g.moveTo(x, 40 - this.rise);
      let y = B.H;
      for (const q of S.b) {
        const R = BALLS[q.k][2] + r,
          d = Math.abs(q.x - x);
        if (d < R) y = Math.min(y, q.y - Math.sqrt(R * R - d * d) + r);
      }
      g.lineTo(x, y);
      g.stroke();
      g.setLineDash([]);
      g.drawImage(this.ball(S.now, r), x - r * 2.05, -r - this.rise + 66 - r * 2.05 + Math.sin(Flat.t * 3) * 2, r * 4.1, r * 4.1);
    }
    for (const q of [...S.b].sort((a, b) => a.y - b.y)) {
      const r = BALLS[q.k][2],
        z = 1 + Math.sin(q.pop * Math.PI) * 0.16,
        v = Math.max(-0.35, Math.min(0.35, (q.x - q.px) * 0.25));
      q.a += (v - q.a) * 0.15;
      const br = 1 + Math.sin(Flat.t * 2 + q.id) * 0.008;
      g.save();
      g.translate(q.x, q.y);
      g.rotate(q.a);
      g.scale(z * br, z / br);
      g.drawImage(this.ball(q.k, r), -r * 2.05, -r * 2.05, r * 4.1, r * 4.1);
      g.restore();
    }
    g.restore();
    // Evolution chain: shows the merge order from chick up to bear right below the crate.
    {
      const W = Math.min(Flat.R - Flat.L - 16, (BOX.W + 44) * k + 18),
        h = Flat.wide ? 30 : 38,
        x0 = (Flat.L + Flat.R - W) / 2,
        y = this.evoY,
        step = (W - 22) / BALLS.length;
      g.save();
      g.fillStyle = '#fdf3dfe8';
      g.strokeStyle = '#c9a27e';
      g.lineWidth = 2;
      g.beginPath();
      g.roundRect(x0, y - h / 2, W, h, h / 2);
      g.fill();
      g.stroke();
      for (let i = 0; i < BALLS.length; i++) {
        const cx = x0 + 11 + step * (i + 0.5),
          sz = Math.min(h * 0.72, step * 0.78) * (0.76 + (i / 7) * 0.32),
          cur = i === S.now,
          seen = i <= Math.max(S.big, 2);
        if (cur) {
          g.fillStyle = '#ffcf45';
          g.beginPath();
          g.arc(cx, y, sz * 0.56, 0, 7);
          g.fill();
        }
        g.globalAlpha = seen || cur ? 1 : 0.45;
        g.drawImage(App.round(BALLS[i][1], 96), cx - sz / 2, y - sz / 2, sz, sz);
        g.globalAlpha = 1;
        if (i < BALLS.length - 1) {
          g.fillStyle = '#b98f6b';
          g.font = '700 12px Fredoka, sans-serif';
          g.textAlign = 'center';
          g.textBaseline = 'middle';
          g.fillText('›', cx + step * 0.5, y);
        }
      }
      g.restore();
    }
    for (const h of this.ghosts) {
      g.globalAlpha = 1 - h.t;
      g.lineWidth = 8 * (1 - h.t) + 1;
      g.strokeStyle = '#fff6c8';
      g.beginPath();
      g.arc(h.x, h.y, h.r * (0.8 + h.t * 0.9), 0, 7);
      g.stroke();
      g.globalAlpha = 1;
    }
  },
  set(x: number) {
    this.x = (x - this.ox) / this.k;
  },
  down(x: number) {
    this.aim = true;
    this.set(x);
  },
  move(x: number) {
    if (this.aim) this.set(x);
  },
  hover(x: number) {
    this.set(x);
  },
  cancel() {
    this.aim = false;
  },
  up(x: number) {
    if (!this.aim) return;
    this.aim = false;
    this.set(x);
    if (this.over || this.wait) return;
    this.S.drop(this.x);
    this.wait = 0.5;
    Sound.go();
    App.buzz(8);
  },
  merged(e: Merge) {
    const X = this.ox + e.x * this.k,
      Y = this.oy + e.y * this.k,
      S = this.S;
    Sound.pop(e.k, e.chain);
    App.buzz(e.k > 4 ? [15, 30, 25] : 12);
    Flat.burst(X, Y, 'heart', 3 + e.k);
    Flat.burst(X, Y, 'star', 3 + e.chain * 2, 120 + e.k * 20);
    const h = { x: X, y: Y, r: BALLS[Math.min(7, e.k)][2] * this.k, t: 0 };
    this.ghosts.push(h);
    Flat.tween(
      420,
      t => {
        h.t = t;
      },
      () => {
        this.ghosts.splice(this.ghosts.indexOf(h), 1);
      }
    );
    if (e.chain > 1) Flat.words('Snuggle x' + e.chain, X, Y - 20, '#ff9db0', 20 + e.chain * 3);
    else if (e.k > 4) Flat.words(e.k > 7 ? 'Sweet dreams!' : 'A ' + BALLS[e.k][0] + '!', X, Y - 20);
    this.goals.forEach((q, i) => {
      if (!this.done[i] && q[1](S)) {
        this.done[i] = true;
        S.score += q[2] * 5;
        Flat.words(q[0] + ' ✓', Flat.W / 2, this.oy - 10, '#8fe0a8', 24);
        Sound.chime(2);
      }
    });
    const st = STEPS.filter(v => S.score >= v).length;
    if (st > this.stars) {
      this.stars = st;
      Sound.chime(st);
      App.earlyWin('drop');
    }
    this.hud();
  },
  finish() {
    this.over = true;
    const S = this.S;
    Sound.lose();
    const end = () => {
      if (this.daily) {
        const fresh = App.recordDailyDrop(this.dayKey, S.score);
        const biggest = BALLS[Math.min(7, S.big)][0];
        App.win(
          'drop',
          S.score,
          this.stars,
          `Daily Drop #${Daily.number(this.dayId)} · Biggest: ${biggest}${fresh ? ' (Today’s best!)' : ''}`,
          this.done.filter(Boolean).length
        );
      } else {
        App.win(
          'drop',
          S.score,
          this.stars,
          S.score > this.best ? 'A new best!' : 'Everyone’s fast asleep.',
          this.done.filter(Boolean).length
        );
      }
    };
    Flat.later(500, () =>
      this.saved
        ? end()
        : App.ask('The crate is overflowing', 'Tuck the smallest ones into bed to make room? You can do this once.', [
            ['Finish', end],
            [
              'Make room',
              () => {
                this.saved = true;
                this.over = false;
                S.end = false;
                S.hot = 0;
                const small = [...S.b].sort((a, b) => a.k - b.k).slice(0, Math.ceil(S.b.length * 0.3));
                for (const q of small) Flat.burst(this.ox + q.x * this.k, this.oy + q.y * this.k, 'puff', 4);
                S.b = S.b.filter(q => !small.includes(q));
                Sound.yawn();
              },
              'leaf'
            ]
          ])
    );
  }
};
Modes.drop = Drop;
