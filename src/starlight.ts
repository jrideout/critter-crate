// Starlight (Secret 6th game): drag ribbons of starlight across the night sky to connect each critter to its twin without crossing paths.
import { Sound } from './sound';
import { Modes, Flat, type G2 } from './play2d';
import { App } from './app';
import { StarGame, starDef } from './starsim';

export const Starlight = {
  id: 'starlight' as const,
  name: 'Starlight',
  theme: 'stars',
  level: 0,
  G: null! as StarGame,
  drag: -1,
  beforeDrag: null as number[][] | null,
  moved: false,
  startCell: -1,
  helps: 0,
  hints: 3,
  over: false,
  bx: 0, // board origin and cell size
  by: 0,
  cell: 60,
  open(level: number) {
    this.G = new StarGame(starDef(level));
    Object.assign(this, { drag: -1, beforeDrag: null, moved: false, startCell: -1, helps: 0, hints: 3, over: false });
    App.teach('starlight', 'Drag from a critter to its matching twin to weave a ribbon of starlight.', level === 0);
    this.hud();
  },
  hud() {
    const G = this.G;
    App.hud({
      level: this.level,
      title: 'Starlight ' + (this.level + 1),
      info: G.paired + '/' + G.pairs.length + ' linked',
      bar: G.paired / G.pairs.length,
      lost: this.helps,
      goals: [],
      buttons: [
        [
          'Undo',
          () => {
            if (this.over || !G.undo()) return;
            Sound.undo();
            this.hud();
          },
          !G.past.length
        ],
        [
          'Hint ' + this.hints,
          () => {
            if (this.over || !this.hints) return;
            const id = G.hint();
            if (id < 0) return;
            this.hints--;
            this.helps++;
            Sound.chime(2);
            const p = G.pairs[id],
              a = this.xy(p.a),
              b = this.xy(p.b);
            Flat.burst(a.x, a.y, 'star', 8, 130);
            Flat.burst(b.x, b.y, 'star', 8, 130);
            this.hud();
            this.checkWin();
          },
          !this.hints
        ],
        [
          'Clear',
          () => {
            if (this.over || G.filled === 0) return;
            const before = G.snapshot();
            G.clearAll();
            G.pushPast(before);
            Sound.undo();
            this.hud();
          },
          G.filled === 0
        ]
      ]
    });
  },
  fit() {
    if (!this.G) return;
    const { L, R, top, bottom } = Flat,
      W = R - L,
      H = bottom - top,
      n = this.G.size;
    this.cell = Math.min((W - 28) / n, (H - 28) / n, 84);
    this.bx = L + (W - this.cell * n) / 2;
    this.by = top + (H - this.cell * n) / 2;
  },
  xy(cell: number) {
    const r = Math.floor(cell / this.G.size),
      c = cell % this.G.size;
    return { x: this.bx + (c + 0.5) * this.cell, y: this.by + (r + 0.5) * this.cell };
  },
  cellAt(x: number, y: number) {
    const c = Math.floor((x - this.bx) / this.cell),
      r = Math.floor((y - this.by) / this.cell),
      n = this.G.size;
    if (c < 0 || c >= n || r < 0 || r >= n) return -1;
    return r * n + c;
  },
  frame(g: G2) {
    const G = this.G,
      n = G.size,
      s = this.cell,
      W = n * s,
      pad = 12;

    // Deep starry board frame
    g.save();
    g.fillStyle = '#1b204a';
    g.strokeStyle = '#d9b56c';
    g.lineWidth = 4;
    g.beginPath();
    g.roundRect(this.bx - pad, this.by - pad, W + pad * 2, W + pad * 2, 24);
    g.fill();
    g.stroke();

    // Subtle constellation grid cells & twinkling background dots
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        const idx = r * n + c,
          x = this.bx + c * s,
          y = this.by + r * s,
          own = G.owner(idx);
        if (own >= 0) {
          g.fillStyle = G.pairs[own].color + '26';
          g.beginPath();
          g.roundRect(x + 3, y + 3, s - 6, s - 6, 10);
          g.fill();
        }
        g.strokeStyle = 'rgba(255,244,210,0.12)';
        g.lineWidth = 1.5;
        g.strokeRect(x + 2, y + 2, s - 4, s - 4);
        if (!G.endpoints.has(idx) && own < 0) {
          const tw = 0.35 + 0.45 * Math.abs(Math.sin(Flat.t * 1.4 + idx * 1.7));
          g.fillStyle = `rgba(255,243,196,${tw})`;
          g.beginPath();
          g.arc(x + s / 2, y + s / 2, 2.8, 0, 7);
          g.fill();
        }
      }
    }

    // Glowing starlight ribbons for every path
    g.lineCap = 'round';
    g.lineJoin = 'round';
    for (const pair of G.pairs) {
      const path = G.paths[pair.id];
      if (path.length < 2) continue;
      const done = G.isPaired(pair.id);
      const drawPath = () => {
        g.beginPath();
        path.forEach((cell, i) => {
          const p = this.xy(cell);
          if (i === 0) g.moveTo(p.x, p.y);
          else g.lineTo(p.x, p.y);
        });
        g.stroke();
      };
      // Outer aurora glow
      g.strokeStyle = pair.color + (done ? '66' : '44');
      g.lineWidth = s * 0.42;
      drawPath();
      // Main ribbon
      g.strokeStyle = pair.color;
      g.lineWidth = s * 0.24;
      drawPath();
      // Inner starlight core
      g.strokeStyle = '#fffaf0cc';
      g.lineWidth = s * 0.08;
      drawPath();
    }

    // Critter endpoints
    for (const pair of G.pairs) {
      const done = G.isPaired(pair.id),
        active = this.drag === pair.id;
      for (const cell of [pair.a, pair.b]) {
        const p = this.xy(cell),
          r = s * 0.38 * (active ? 1.08 : 1);
        g.fillStyle = pair.color;
        g.strokeStyle = done ? '#fff6c8' : '#2c2957';
        g.lineWidth = done ? 3.5 : 3;
        g.beginPath();
        g.arc(p.x, p.y, r, 0, 7);
        g.fill();
        g.stroke();
        const head = App.head(pair.animal),
          hs = r * 2.15;
        g.drawImage(head, p.x - hs / 2, p.y - hs / 2 - r * 0.05, hs, hs);
      }
    }
    g.restore();
  },
  down(x: number, y: number) {
    if (this.over) return;
    const cell = this.cellAt(x, y);
    if (cell < 0) return;
    this.beforeDrag = this.G.snapshot();
    const id = this.G.startDrag(cell);
    if (id < 0) {
      this.beforeDrag = null;
      return;
    }
    this.drag = id;
    this.startCell = cell;
    this.moved = false;
    Sound.tick();
    App.buzz(8);
  },
  move(x: number, y: number) {
    if (this.over || this.drag < 0) return;
    const cell = this.cellAt(x, y);
    if (cell < 0) return;
    const res = this.G.stepDrag(this.drag, cell);
    if (res === 'moved' || res === 'back') {
      this.moved = true;
      Sound.hop(this.G.paths[this.drag].length);
      this.hud();
    } else if (res === 'paired') {
      this.moved = true;
      const p = this.xy(cell);
      Flat.burst(p.x, p.y, 'star', 10, 150);
      Sound.chord(this.G.paired);
      App.buzz([12, 24, 12]);
      this.hud();
    }
  },
  up() {
    if (this.drag < 0) return;
    const id = this.drag;
    this.drag = -1;
    // Tapping an already-connected endpoint without dragging clears that ribbon.
    if (!this.moved && this.beforeDrag) {
      const was = this.beforeDrag[id];
      if (was.length > 1) {
        this.G.clearPair(id);
        Sound.undo();
      } else {
        this.G.paths = this.beforeDrag;
      }
    }
    if (this.beforeDrag) this.G.pushPast(this.beforeDrag);
    this.beforeDrag = null;
    this.hud();
    this.checkWin();
  },
  cancel() {
    this.up();
  },
  checkWin() {
    const G = this.G;
    if (this.over || !G.won) return;
    this.over = true;
    const full = G.filled === G.size * G.size;
    for (const pair of G.pairs) {
      const a = this.xy(pair.a),
        b = this.xy(pair.b);
      Flat.burst(a.x, a.y, 'star', 6, 170);
      Flat.burst(b.x, b.y, 'star', 6, 170);
    }
    if (full) Flat.words('Full Sky! ✨', Flat.W / 2, this.by - 14, '#ffd859', 28);
    Sound.win();
    App.buzz([20, 50, 20]);
    const stars = Math.max(1, 3 - this.helps);
    Flat.later(680, () =>
      App.win(
        'starlight',
        this.level,
        stars,
        full ? 'Every star in the constellation is aglow!' : 'All critters reunited across the night sky!'
      )
    );
  }
};
Modes.starlight = Starlight;
