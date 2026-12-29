// What the flat modes (Critter Stacks, Snack Snapper, Tray Trio, Critter Drop) share: a canvas, sprites, sparkles, the score strip and fingers.
// A mode is { id, name, open(level), frame(g, dt), down(x, y), move(x, y), up(x, y) }. Coordinates are screen pixels.
const Modes = {};
const Flat = {
  cv: null, g: null, W: 1, H: 1, top: 120, bottom: 700, mode: null, bits: [], t: 0, cache: new Map(), queue: [],
  init(cv) { this.cv = cv; this.g = cv.getContext('2d'); let on = null; const at = (e, f) => { if (this.mode && this.mode[f]) this.mode[f](e.clientX, e.clientY, e); };
    cv.addEventListener('pointerdown', e => { Sound.wake(); App.touched(); if (on !== null) return; on = e.pointerId; try { cv.setPointerCapture(on); } catch (_) {} at(e, 'down'); });
    cv.addEventListener('pointermove', e => { if (e.pointerId === on) { const list = e.getCoalescedEvents ? e.getCoalescedEvents() : []; for (const q of list.length ? list : [e]) at(q, 'move'); } else if (on === null && e.pointerType === 'mouse') at(e, 'hover'); });
    const end = e => { if (e.pointerId !== on) return; on = null; at(e, e.type === 'pointerup' ? 'up' : 'cancel'); }; cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end); },
  size(W, H, dpr) { this.W = W; this.H = H; this.k = Math.min(2, dpr); this.cv.width = Math.round(W * this.k); this.cv.height = Math.round(H * this.k); if (this.mode) this.fit(); },
  fit() { const q = document.querySelector('section[data-s=mini]'), head = q.firstElementChild.getBoundingClientRect().bottom, safe = parseFloat(getComputedStyle(q).paddingBottom) - 20, a = document.getElementById('goals').getBoundingClientRect(), f = document.getElementById('mfoot').getBoundingClientRect(), wide = this.H < 520; this.top = wide ? head + 36 : Math.max(a.bottom, head + 10) + 8; this.bottom = wide || !f.height ? this.H - 12 - safe : f.top - 10; this.mode.fit && this.mode.fit(); },
  open(id, level) { this.mode = Modes[id]; this.bits = []; this.queue = []; this.mode.level = level; this.mode.open(level); this.fit(); },
  close() { this.mode = null; },
  // A picture drawn once and kept. draw(g, w, h) works in ordinary pixels.
  sprite(name, w, h, draw) { let c = this.cache.get(name); if (!c) { c = document.createElement('canvas'); const k = 2; c.width = Math.ceil(w * k); c.height = Math.ceil(h * k); c.w = w; c.h = h; const g = c.getContext('2d'); g.scale(k, k); g.lineCap = g.lineJoin = 'round'; draw(g, w, h); this.cache.set(name, c); } return c; },
  put(c, x, y, s = 1, r = 0, sy = s) { const g = this.g, w = c.w || c.width, h = c.h || c.height; if (r || s !== 1 || sy !== 1) { g.save(); g.translate(x, y); if (r) g.rotate(r); g.scale(s, sy); g.drawImage(c, -w / 2, -h / 2, w, h); g.restore(); } else g.drawImage(c, x - w / 2, y - h / 2, w, h); },
  // Little timed things: later(ms, f) and tween(ms, f(t), end)
  tween(ms, f, end, wait = 0) { const q = { t: -wait, ms, f, end }; this.queue.push(q); return q; }, later(ms, f) { return this.tween(ms, () => {}, f); },
  burst(x, y, kind, n, power = 160) { if (App.calm) n = Math.min(n, 3); const cols = ['#f67f66', '#fbd25c', '#7fd8b1', '#a996e6', '#79c3ee', '#f7a8c9']; for (let i = 0; i < n && this.bits.length < 220; i++) { const a = Math.random() * 6.283, v = power * (.35 + Math.random() * .75); this.bits.push({ k: kind, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - (kind === 'paper' ? power * .5 : 0), r: Math.random() * 6, vr: (Math.random() - .5) * 9, t: 0, life: .5 + Math.random() * (kind === 'paper' ? .9 : .35), s: .6 + Math.random() * .6, c: cols[i % 6] }); } },
  words(text, x, y, col = '#fbc447', size = 26) { this.bits.push({ k: 'text', text, x, y, vx: 0, vy: -42, r: 0, vr: 0, t: 0, life: 1.1, s: size, c: col }); },
  star(g, x, y, r, fill = '#ffcf45', edge = '#b57424') { g.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, q = i % 2 ? r * .52 : r; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); g.lineJoin = 'round'; g.lineWidth = r * .32; g.strokeStyle = edge; g.stroke(); g.fillStyle = fill; g.fill(); },
  frame(dt) {
    const g = this.g, m = this.mode; g.setTransform(this.k, 0, 0, this.k, 0, 0); g.clearRect(0, 0, this.W, this.H); if (!m) return; this.t += dt;
    for (const q of [...this.queue]) { if (!this.queue.includes(q)) continue; q.t += dt * 1000; if (q.t < 0) continue; const t = Math.min(1, q.t / q.ms); q.f(t); if (t >= 1) { const i = this.queue.indexOf(q); if (i >= 0) this.queue.splice(i, 1); q.end && q.end(); } }
    m.frame(g, dt);
    this.bits = this.bits.filter(b => (b.t += dt) < b.life); for (const b of this.bits) { const p = b.t / b.life; if (b.k === 'paper') b.vy += 520 * dt; else { b.vx *= 1 - dt * 2.4; b.vy *= 1 - dt * (b.k === 'text' ? .8 : 2.4); } b.x += b.vx * dt; b.y += b.vy * dt; b.r += b.vr * dt; g.save(); g.globalAlpha = p < .6 ? 1 : (1 - p) / .4; g.translate(b.x, b.y);
      if (b.k === 'text') { const z = Math.min(1, b.t * 7); g.scale(z, z); g.font = `700 ${b.s}px Fredoka, sans-serif`; g.textAlign = 'center'; g.lineJoin = 'round'; g.lineWidth = b.s * .28; g.strokeStyle = '#7d4030'; g.strokeText(b.text, 0, 0); g.fillStyle = b.c; g.fillText(b.text, 0, 0); }
      else if (b.k === 'paper') { g.rotate(b.r); g.fillStyle = b.c; g.fillRect(-4, -3 * Math.cos(b.r * 2), 8, 6 * Math.abs(Math.cos(b.r * 2)) + 1); } else if (b.k === 'star') { g.rotate(b.r * .3); this.star(g, 0, 0, 7 * b.s * (1 - p * .5)); } else if (b.k === 'heart') { g.fillStyle = '#ff6b82'; const s = 9 * b.s; g.beginPath(); g.moveTo(0, s); g.bezierCurveTo(-s * 1.8, -s * .3, -s * .8, -s * 1.4, 0, -s * .4); g.bezierCurveTo(s * .8, -s * 1.4, s * 1.8, -s * .3, 0, s); g.fill(); } else { g.fillStyle = '#fff'; const s = 9 * b.s * (1 + p); for (const [x, y, r] of [[-.6, .2, .7], [.5, .1, .8], [0, -.5, .7]]) { g.beginPath(); g.arc(x * s, y * s, r * s, 0, 7); g.fill(); } } g.restore(); }
  }
};
