// Critter Stacks. Put stacks from the tray on the board. Touching stacks with the same animal on top hop together;
// ten alike in one pile and that animal is reunited with its family. Sleepy tiles are wild: a hop beside them wakes them as that animal.
const HEX = [[1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1], [1, -1]], ck = (q, r) => q + ',' + r;
const SKIN = {                                                       // which animal, and the colour of its tiles
  fox: [0, '#f0825c'], penguin: [1, '#6f93c4'], otter: [2, '#a08470'], redpanda: [3, '#a8432f'], chick: [6, '#fbd25c'], frog: [8, '#86c96d'], bunny: [5, '#f6dfe4'], sleepy: [-1, '#a996e6']
}, SKINS = ['fox', 'penguin', 'otter', 'redpanda', 'chick', 'frog', 'bunny'];
// kinds: how many animals, need: how many of each to reunite, big: tiles in a full pile, sleepy: chance of a sleepy stack
const STACK_LEVELS = [
  { shape: 'r2', kinds: 2, need: [1, 1], big: 8 },
  { shape: 'r2', kinds: 3, need: [1, 1, 1], big: 8 },
  { shape: 'r2', kinds: 3, need: [2, 1, 1], big: 8 },
  { shape: 'r2', kinds: 4, need: [2, 1, 1, 1], big: 8, sleepy: .1 },
  { shape: 'gap', kinds: 4, need: [2, 2, 1, 1], big: 8, sleepy: .08 },
  { shape: 'r2', kinds: 4, need: [2, 2, 2, 2], big: 8, sleepy: .08 },
  { shape: 'wide', kinds: 5, need: [2, 2, 2, 1, 1], big: 8, sleepy: .08, pre: 3 },
  { shape: 'r2', kinds: 3, need: [3, 3, 2], big: 10, sleepy: .08 },
  { shape: 'ring', kinds: 4, need: [2, 2, 2, 2], big: 10, sleepy: .08, pre: 2 },
  { shape: 'wide', kinds: 5, need: [3, 3, 2, 2, 2], big: 10, sleepy: .08, pre: 4 },
  { shape: 'r2', kinds: 4, need: [3, 3, 3, 2], big: 10, sleepy: .07 },
  { shape: 'big', kinds: 6, need: [2, 2, 2, 2, 2, 2], big: 8, sleepy: .06, pre: 4 },
  { shape: 'gap', kinds: 4, need: [3, 3, 3, 3], big: 10, sleepy: .08, pre: 3 },
  { shape: 'wide', kinds: 5, need: [3, 3, 3, 3, 2], big: 10, sleepy: .06, pre: 4 },
  { shape: 'r2', kinds: 5, need: [2, 2, 2, 2, 2], big: 8, sleepy: .08, pre: 3 },
  { shape: 'big', kinds: 6, need: [3, 3, 2, 2, 2, 2], big: 10, sleepy: .06, pre: 5 },
  { shape: 'ring', kinds: 4, need: [4, 3, 3, 3], big: 10, sleepy: .08, pre: 3 },
  { shape: 'wide', kinds: 6, need: [3, 3, 2, 2, 2, 2], big: 10, sleepy: .07, pre: 5 },
  { shape: 'big', kinds: 6, need: [3, 3, 3, 3, 3, 3], big: 10, sleepy: .06, pre: 6 },
  { shape: 'big', kinds: 6, need: [4, 4, 4, 3, 3, 3], big: 10, sleepy: .06, pre: 6 }
];
const stackDef = i => STACK_LEVELS[i] || (() => { const R = rng(i * 991 + 3), b = STACK_LEVELS[10 + Math.floor(R() * 10)]; return { ...b, need: b.need.map(n => n + Math.floor(R() * 2)) }; })();
function hexCells(shape) {
  const out = []; for (let q = -3; q <= 3; q++) for (let r = -4; r <= 4; r++) { const d = Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r)); const row = r + q / 2;
    if (shape === 'wide' ? Math.abs(q) <= 2 && Math.abs(row) <= 2.5 : shape === 'big' ? d <= 3 && Math.abs(q) <= 2 || d <= 2 : d <= 2) { if (shape === 'ring' && d === 0) continue; if (shape === 'gap' && d === 2 && (q === 2 && r === -1 || q === -2 && r === 1)) continue; out.push([q, r]); } } return out;
}
class StackGame {                                                    // the rules only, so the computer can play it for balancing
  constructor(def, seed) {
    this.def = def; this.R = rng(seed); const first = Math.floor(this.R() * SKINS.length); this.kinds = Array.from({ length: def.kinds }, (_, i) => SKINS[(first + i) % SKINS.length]); this.need = def.need.slice(); this.got = def.need.map(() => 0); this.cells = new Map(hexCells(def.shape).map(([q, r]) => [ck(q, r), { q, r, s: [] }])); this.tray = []; this.count = 0;
    const spots = [...this.cells.values()]; for (let i = 0; i < (def.pre || 0); i++) { const c = spots.splice(Math.floor(this.R() * spots.length), 1)[0]; const near = this.near(c).map(n => n.s[n.s.length - 1]), k = this.kinds.find(x => !near.includes(x)); if (k) c.s = Array(2 + Math.floor(this.R() * 3)).fill(k); } this.deal();
  }
  near(c) { return HEX.map(([a, b]) => this.cells.get(ck(c.q + a, c.r + b))).filter(Boolean); }
  free() { return [...this.cells.values()].filter(c => !c.s.length); }
  // Dealing is random but kind: it leans towards animals that are already on top somewhere, more so when the board fills up.
  one() {
    const R = this.R, d = this.def, tops = [...this.cells.values()].filter(c => c.s.length && c.s[c.s.length - 1] !== 'sleepy').map(c => c.s[c.s.length - 1]), tight = this.free().length / this.cells.size, open = this.kinds.filter((k, i) => this.got[i] < this.need[i]);
    if (this.count > 3 && R() < (d.sleepy || 0)) return Array(3 + Math.floor(R() * 2)).fill('sleepy');
    const pick = () => tops.length && R() < (tight < .3 ? .6 : .22) ? tops[Math.floor(R() * tops.length)] : R() < .6 && open.length ? open[Math.floor(R() * open.length)] : this.kinds[Math.floor(R() * this.kinds.length)];
    const parts = tight < .2 ? 1 : R() < .3 ? 1 : R() < .7 ? 2 : 3, out = []; for (let i = 0; i < parts; i++) { const k = pick(); if (out[out.length - 1] === k) continue; const n = parts === 1 ? 3 + Math.floor(R() * 2) : 1 + Math.floor(R() * 3); for (let j = 0; j < n; j++) out.push(k); } return out;
  }
  deal() { this.tray = [this.one(), this.one(), this.one()]; this.count += 3; }
  place(i, cell) { cell.s = this.tray[i]; this.tray[i] = null; }
  run(c) { const k = c.s[c.s.length - 1]; let n = 0; while (n < c.s.length && c.s[c.s.length - 1 - n] === k) n++; return n; }
  // The next thing that happens on its own: { hop: [from, to, n] }, { free: cell, k, n }, { wake: [cells], k } or null when the board is at rest.
  next() {
    const top = c => c.s[c.s.length - 1], parts = c => c.s.reduce((n, k, i) => n + (i === 0 || c.s[i - 1] !== k), 0); let best = null;
    for (const a of this.cells.values()) { const k = top(a); if (!k || k === 'sleepy') continue; for (const b of this.near(a)) if (top(b) === k) { const v = (parts(a) - parts(b)) * 20 + (this.run(b) - this.run(a)) + (a.q * 7 + a.r) * .001; if (!best || v > best.v) best = { v, hop: [a, b, this.run(a)], k }; } }
    if (best) return best;
    for (const c of this.cells.values()) if (top(c) && top(c) !== 'sleepy' && this.run(c) >= this.def.big) return { free: c, k: top(c), n: this.run(c) };
    return null;
  }
  // Do it. Returns the sleepy cells it woke.
  apply(e) {
    if (e.free) { e.free.s.length -= e.n; const i = this.kinds.indexOf(e.k); if (i >= 0) this.got[i]++; return this.wake(e.free, e.k); }
    const [a, b, n] = e.hop; a.s.length -= n; for (let i = 0; i < n; i++) b.s.push(e.k); return this.wake(b, e.k);
  }
  wake(c, k) { const out = this.near(c).filter(n => n.s[n.s.length - 1] === 'sleepy'); for (const n of out) n.s = n.s.map(x => x === 'sleepy' ? k : x); return out; }
  get won() { return this.need.every((n, i) => this.got[i] >= n); }
  get stuck() { return !this.free().length; }
}
if (typeof module !== 'undefined') module.exports = { StackGame, stackDef, STACK_LEVELS };
else Modes.stacks = {
  id: 'stacks', name: 'Critter Stacks', theme: 'leaves', G: null, drag: null, busy: false,
  open(level) {
    this.G = new StackGame(stackDef(level), level * 77 + 5 + (App.tries('stacks', level) * 1013)); Object.assign(this, { drag: null, picked: null, busy: false, helps: 0, scoops: 1, swaps: 1, scoop: false, saved: false, over: false, lift: new Map(), hops: [], pops: [], freed: [], kin: [], past: null });
    App.teach('stacks', 'Drag a stack onto the board. Matching animals hop together.', level === 0); if (level === 3) App.teach('sleepy', 'Sleepy tiles wake up when animals hop beside them, and turn into that animal!', true); this.hud();
  },
  hud() {
    const G = this.G, all = G.need.reduce((a, b) => a + b), got = G.got.reduce((n, v, i) => n + Math.min(v, G.need[i]), 0);
    App.hud({ level: this.level, info: 'Pile of ' + G.def.big, bar: got / all, lost: this.helps, goals: G.kinds.map((k, i) => [App.head(SKIN[k][0]), G.got[i] >= G.need[i] ? '✓' : G.got[i] + '/' + G.need[i], G.got[i] >= G.need[i]]),
      buttons: [['Undo', () => this.undo(), !this.past], ['Scoop ' + this.scoops, () => { this.scoop = !this.scoop; App.say(this.scoop ? 'Tap a stack on the board to scoop it away.' : ''); }, !this.scoops], ['New tray ' + this.swaps, () => { if (this.busy || !this.swaps) return; this.swaps--; this.helps++; G.deal(); this.past = null; Sound.undo(); this.hud(); }, !this.swaps]] });
  },
  fit() {
    const G = this.G; if (!G) return; const { L, R, top, bottom, wide } = Flat, W = R - L, xs = [...G.cells.values()].map(c => c.q * 1.5), ys = [...G.cells.values()].map(c => (c.r + c.q / 2) * 1.732 * .84), w = Math.max(...xs) - Math.min(...xs) + 2.1, h = Math.max(...ys) - Math.min(...ys) + 1.9, trayH = wide ? 0 : Math.min(150, (bottom - top) * .24), bw = wide ? W - 104 : W, bh = bottom - top - trayH;
    this.s = Math.min((bw - 20) / w, (bh - 26) / (h + .9), 74); this.cx = L + (wide ? bw / 2 : W / 2) - this.s * (Math.max(...xs) + Math.min(...xs)) / 2; this.cy = top + bh / 2 + this.s * .42; this.tray = [0, 1, 2].map(i => wide ? { x: R - 50, y: top + (i + .72) * (bottom - top) / 3.05 } : { x: W / 2 + (i - 1) * Math.min(118, W * .29), y: bottom - trayH * .3 }); this.trayBox = wide ? [R - 98, top, 96, bottom - top] : [W / 2 - Math.min(190, W / 2 - 10), bottom - trayH * .62, Math.min(380, W - 20), trayH * .6];
  },
  xy(c) { return { x: this.cx + c.q * 1.5 * this.s, y: this.cy + (c.r + c.q / 2) * 1.732 * .84 * this.s }; },
  hexPath(g, x, y, s) { g.beginPath(); for (let i = 0; i < 6; i++) g.lineTo(x + Math.cos(i * Math.PI / 3) * s, y + Math.sin(i * Math.PI / 3) * s * .84); g.closePath(); },
  tile(k, face) {
    const s = Math.round(this.s), h = s * .27; return Flat.sprite('hex' + k + face + s, s * 2.3, s * 2.5, (g, w, H) => {
      const x = w / 2, y = H * .5, col = new THREE.Color(SKIN[k][1]), mix = (c, a) => '#' + col.clone().lerp(new THREE.Color(c), a).getHexString(), q = s * .92; g.lineWidth = 2.4; g.strokeStyle = mix('#4d2017', .62);
      g.beginPath(); for (const i of [0, 1, 2, 3]) g.lineTo(x + Math.cos(i * Math.PI / 3) * q, y + Math.sin(i * Math.PI / 3) * q * .84 + h); g.lineTo(x - q, y); g.lineTo(x + q, y); g.closePath(); g.fillStyle = mix('#6a2a2a', .2); g.fill(); g.stroke(); if (k === 'redpanda') { g.save(); g.clip(); g.fillStyle = '#e99a5c'; for (const d of [-.55, 0, .55]) g.fillRect(x + d * q - q * .1, y, q * .2, H); g.restore(); g.stroke(); }
      g.beginPath(); g.moveTo(x - q * .5, y + q * .727 + h * .45); g.lineTo(x + q * .5, y + q * .727 + h * .45); g.lineWidth = 2; g.strokeStyle = mix('#ffffff', .35); g.stroke(); g.lineWidth = 2.4; g.strokeStyle = mix('#4d2017', .62); this.hexPath(g, x, y, q); g.fillStyle = mix('#ffffff', .08); g.fill(); g.stroke(); this.hexPath(g, x, y, q * .86); g.lineWidth = 2; g.strokeStyle = mix('#ffffff', .4); g.stroke();
      if (!face) return; if (k === 'sleepy') { g.strokeStyle = g.fillStyle = '#4e3f8f'; g.lineWidth = s * .065; for (const d of [-1, 1]) { g.beginPath(); g.arc(x + d * s * .27, y, s * .12, .2, Math.PI - .2); g.stroke(); } g.beginPath(); g.arc(x, y + s * .27, s * .07, 0, 7); g.fill(); g.font = `700 ${s * .34}px Fredoka, sans-serif`; g.fillText('z', x + s * .42, y - s * .22); g.fillStyle = '#8571cf'; g.beginPath(); g.moveTo(x - s * .55, y - s * .3); g.quadraticCurveTo(x - s * .1, y - s * 1.1, x + s * .42, y - s * .62); g.quadraticCurveTo(x + s * .15, y - s * .55, x + s * .12, y - s * .34); g.closePath(); g.fill(); g.strokeStyle = '#fff8ea'; g.lineWidth = s * .13; g.beginPath(); g.moveTo(x - s * .55, y - s * .3); g.lineTo(x + s * .14, y - s * .36); g.stroke(); g.fillStyle = '#fff8ea'; g.beginPath(); g.arc(x + s * .44, y - s * .6, s * .1, 0, 7); g.fill(); }
      else { const im = App.head(SKIN[k][0]), z = s * 1.62; g.drawImage(im, x - z / 2, y - z * .6, z, z); }
    });
  },
  stack(g, s, x, y, up = 0) { const h = this.s * .27; g.fillStyle = 'rgba(80,45,30,.2)'; this.hexPath(g, x + 3, y + h + 4 + up * .3, this.s * .92); g.fill(); s.forEach((k, i) => Flat.put(this.tile(k, i === s.length - 1), x, y - i * h - up)); if (s.length > 4) { const n = this.G.run({ s }); if (s[s.length - 1] !== 'sleepy' && n > 4) { const ty = y - (s.length - 1) * h - up + this.s * .5; g.font = `700 ${Math.max(14, this.s * .36)}px Fredoka, sans-serif`; g.textAlign = 'center'; g.lineWidth = 5; g.strokeStyle = '#6a4331'; g.strokeText(n, x, ty + this.s * .18); g.fillStyle = '#fff'; g.fillText(n, x, ty + this.s * .18); } } },
  frame(g) {
    const G = this.G, s = this.s, cells = [...G.cells.values()].map(c => ({ c, ...this.xy(c) })).sort((a, b) => a.y - b.y || a.x - b.x);
    g.fillStyle = '#c99a70'; for (const { x, y } of cells) { this.hexPath(g, x, y + s * .36, s * 1.13); g.fill(); } g.fillStyle = '#a97a52'; g.fillStyle = '#f7e2bf'; for (const { x, y } of cells) { this.hexPath(g, x, y, s * 1.13); g.fill(); }
    const aim = this.drag && this.drag.cell; for (const { c, x, y } of cells) { this.hexPath(g, x, y, s * .93); g.fillStyle = aim === c ? '#ffe08a' : (this.picked !== null && !c.s.length) ? '#fff6dc' : '#f2d7ae'; g.fill(); g.lineWidth = 2; g.strokeStyle = '#d9b483'; g.stroke(); }
    if (this.trayBox) { const [x, y, w, h] = this.trayBox; g.beginPath(); g.roundRect(x, y, w, h, 24); g.fillStyle = '#c99a70'; g.fill(); g.beginPath(); g.roundRect(x, y - 7, w, h, 24); g.fillStyle = '#f7e2bf'; g.fill(); g.lineWidth = 3; g.strokeStyle = '#d9b483'; g.stroke(); }
    for (const { c, x, y } of cells) if (c.s.length) { const p = this.pops.find(p => p.c === c); this.stack(g, c.s, x, y, p ? Math.sin(p.t * Math.PI) * s * .18 : 0); }
    G.tray.forEach((t, i) => { if (t && !(this.drag && this.drag.i === i && this.drag.on)) this.stack(g, t, this.tray[i].x, this.tray[i].y, this.picked === i ? 14 + Math.sin(Flat.t * 6) * 3 : 0); });
    for (const h of this.hops) { if (h.t < 0) continue; const e = h.t, x = h.a.x + (h.b.x - h.a.x) * e, y = h.a.y + (h.b.y - h.a.y) * e - Math.sin(e * Math.PI) * s * 1.15; Flat.put(this.tile(h.k, true), x, y, 1, 0, Math.cos(e * Math.PI) > 0 ? 1 - e * .9 : Math.max(.12, e)); }
    for (const p of this.freed || []) { const im = App.body(SKIN[p.k][0]), z = s * 3.1 * Math.min(1, p.t * 5); g.globalAlpha = p.t > .8 ? (1 - p.t) * 5 : 1; g.drawImage(im, p.x - z / 2, p.y - z * .55 - Math.sin(Math.min(1, p.t * 1.3) * Math.PI * .5) * s * 2, z, z); g.globalAlpha = 1; }
    if (this.drag && this.drag.on) this.stack(g, G.tray[this.drag.i], this.drag.x, this.drag.y, 0);
  },
  cellAt(x, y, empty) { let best = null, d = this.s * 1.25; for (const c of this.G.cells.values()) { if (empty && c.s.length) continue; const p = this.xy(c), top = empty ? 0 : (c.s.length - 1) * this.s * .13, q = Math.hypot(p.x - x, p.y - top - y); if (q < d) { d = q; best = c; } } return best; },
  down(x, y) {
    if (this.busy || this.over) return; const G = this.G; if (this.scoop) { const c = this.cellAt(x, y); if (c && c.s.length) { this.remember(); const p = this.xy(c); c.s = []; this.scoop = false; this.scoops--; this.helps++; Flat.burst(p.x, p.y, 'puff', 9); Sound.undo(); App.say(''); this.hud(); } return; }
    const i = this.tray.findIndex((t, i) => G.tray[i] && Math.abs(x - t.x) < 58 && y > t.y - G.tray[i].length * this.s * .27 - this.s && y < t.y + this.s * 1.1); if (i >= 0) { this.drag = { i, sx: x, sy: y, x, y, on: false, cell: null }; Sound.tick(); return; }
    if (this.picked !== null) { const c = this.cellAt(x, y, true); if (c) this.set(this.picked, c); this.picked = null; }
  },
  move(x, y, e) { const d = this.drag; if (!d) return; if (!d.on && Math.hypot(x - d.sx, y - d.sy) > 8) { d.on = true; this.picked = null; } const t = this.tray[d.i], lift = e.pointerType === 'mouse' ? 0 : 58; d.x = t.x + x - d.sx; d.y = t.y + y - d.sy - lift; if (d.on) d.cell = this.cellAt(d.x, d.y, true); },
  up() { const d = this.drag; this.drag = null; if (!d) return; if (!d.on) { this.picked = this.picked === d.i ? null : d.i; return; } if (d.cell) this.set(d.i, d.cell); }, cancel() { this.drag = null; },
  remember() { const G = this.G; this.past = { cells: [...G.cells].map(([k, c]) => [k, c.s.slice()]), tray: G.tray.map(t => t && t.slice()), got: G.got.slice(), kin: this.kin.slice(), helps: this.helps, scoops: this.scoops }; },
  undo() { const p = this.past, G = this.G; if (!p || this.busy) return; for (const [k, s] of p.cells) G.cells.get(k).s = s; G.tray = p.tray; G.got = p.got; this.kin = p.kin; this.helps = p.helps; this.scoops = p.scoops; this.past = null; Sound.undo(); this.hud(); },
  set(i, c) { this.remember(); this.G.place(i, c); this.pop(c); Sound.bump(); buzzLight(); this.picked = null; this.busy = true; this.chain = 0; if (Flat.bits.length < 200) { const p = this.xy(c); Flat.burst(p.x, p.y + 6, 'puff', 4, 90); } this.step(); this.hud(); },
  pop(c) { const p = { c, t: 0 }; this.pops.push(p); Flat.tween(260, t => { p.t = t; }, () => { this.pops.splice(this.pops.indexOf(p), 1); }); },
  step() {
    const G = this.G, e = G.next(); if (!e) return this.rest(); this.chain++;
    if (e.free) { const p = this.xy(e.free), f = { k: e.k, t: 0, x: p.x, y: p.y - e.free.s.length * this.s * .2 }; const woke = G.apply(e); this.freed = this.freed || []; this.freed.push(f); Flat.tween(1100, t => { f.t = t; }, () => { this.freed.splice(this.freed.indexOf(f), 1); }); Flat.burst(f.x, f.y, 'puff', 8, 190); Flat.burst(f.x, f.y, 'paper', 12 + this.chain * 5, 230); Flat.words(this.chain > 3 ? 'Family party!' : 'Reunited!', f.x, f.y - this.s * 1.6, '#fbc447', 24 + Math.min(this.chain, 6) * 2); Sound.squeak(); Sound.chord(this.chain); App.buzz([20, 40, 30]); this.kin.push(SKIN[e.k][0]); for (const w of woke) this.pop(w); this.hud(); Flat.later(520, () => this.step()); return; }
    const [a, b, n] = e.hop, A = this.xy(a), B = this.xy(b), h = this.s * .27, la = a.s.length, lb = b.s.length; a.s.length -= n; const gap = Math.max(34, 62 - n * 2); for (let i = 0; i < n; i++) { const o = { k: e.k, t: -1, a: { x: A.x, y: A.y - (la - 1 - i) * h }, b: { x: B.x, y: B.y - (lb + i) * h } }; this.hops.push(o); Flat.tween(210, t => { o.t = t; }, () => { this.hops.splice(this.hops.indexOf(o), 1); b.s.push(e.k); Sound.hop(this.chain * 2 + i); }, i * gap); }
    Flat.later(n * gap + 235, () => { const woke = G.wake(b, e.k); for (const w of woke) { this.pop(w); const p = this.xy(w); Flat.burst(p.x, p.y - 20, 'star', 5); } if (woke.length) Sound.yawn(); this.step(); });
  },
  rest() {
    const G = this.G; this.busy = false; if (G.won) { this.over = true; Flat.later(700, () => { App.reunited(this.kin); App.win('stacks', this.level, Math.max(1, 3 - this.helps), 'Everyone’s back with their family!'); }); return; } if (G.tray.every(t => !t)) { G.deal(); Sound.tick(); }
    this.hud(); if (G.stuck) { this.over = true; Flat.later(400, () => App.lose('The board is full', 'stacks', this.level, this.saved ? null : ['Make room', () => { this.saved = true; this.over = false; this.helps++; this.past = null; const list = [...G.cells.values()].sort((a, b) => a.s.length - b.s.length).slice(0, 4); for (const c of list) { const p = this.xy(c); c.s = []; Flat.burst(p.x, p.y, 'puff', 6); } this.hud(); }, 'Make room clears your four smallest stacks and costs a star.'])); }
  }
};
const buzzLight = () => App.buzz(10);
