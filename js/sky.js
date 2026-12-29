// The moving background: a flat canvas behind the crate, drawn 30 times a second from small ready-made pictures.
// Each island has its own air. Everything is pale and slow, so the arrows stay easy to read. Still when the device asks for less motion.
const Sky = {
  cv: null, g: null, W: 1, H: 1, items: [], theme: '', pics: {}, push: 0, t: 0, shade: 1,
  init(cv) { this.cv = cv; this.g = cv.getContext('2d'); },
  size(w, h) { this.W = this.cv.width = w; this.H = this.cv.height = h; const t = this.theme; this.theme = ''; if (t) this.set(t); },
  pic(name, w, h, draw) { if (!this.pics[name]) { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.lineCap = g.lineJoin = 'round'; draw(g); this.pics[name] = c; } return this.pics[name]; },
  art: {
    cloud: [240, 110, g => { g.fillStyle = '#fff'; for (const [x, y, r] of [[60, 72, 32], [104, 50, 42], [150, 62, 36], [190, 78, 26]]) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); } g.fillRect(58, 72, 134, 32); }],
    leaf: [44, 44, g => { g.fillStyle = '#6fbf87'; g.beginPath(); g.moveTo(6, 38); g.quadraticCurveTo(2, 8, 38, 6); g.quadraticCurveTo(40, 38, 6, 38); g.fill(); g.strokeStyle = '#4f9c6a'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(6, 38); g.lineTo(28, 16); g.stroke(); }],
    petal: [36, 36, g => { g.fillStyle = '#f7a8c9'; g.beginPath(); g.moveTo(18, 33); g.bezierCurveTo(-6, 16, 10, 0, 18, 9); g.bezierCurveTo(26, 0, 42, 16, 18, 33); g.fill(); }],
    wing: [30, 40, g => { g.fillStyle = '#fff'; g.beginPath(); g.ellipse(15, 13, 13, 12, .4, 0, 7); g.fill(); g.fillStyle = '#ffd7ea'; g.beginPath(); g.ellipse(12, 29, 9, 9, 0, 0, 7); g.fill(); }],
    fluff: [40, 56, g => { g.strokeStyle = '#fff'; g.lineWidth = 2; for (let i = 0; i < 9; i++) { const a = Math.PI + i / 8 * Math.PI; g.beginPath(); g.moveTo(20, 24); g.lineTo(20 + Math.cos(a) * 17, 24 + Math.sin(a) * 19); g.stroke(); } g.beginPath(); g.moveTo(20, 24); g.lineTo(20, 48); g.stroke(); g.fillStyle = '#c98f3c'; g.beginPath(); g.ellipse(20, 49, 3, 5, 0, 0, 7); g.fill(); }],
    bee: [54, 44, g => { g.fillStyle = '#ffffffd0'; for (const x of [22, 32]) { g.beginPath(); g.ellipse(x, 12, 8, 11, x < 25 ? -.4 : .4, 0, 7); g.fill(); } g.fillStyle = '#ffb62e'; g.beginPath(); g.ellipse(27, 27, 19, 13, 0, 0, 7); g.fill(); g.strokeStyle = '#7a4a2a'; g.lineWidth = 5; for (const x of [21, 31]) { g.beginPath(); g.moveTo(x, 17); g.lineTo(x, 37); g.stroke(); } g.fillStyle = '#5b3129'; g.beginPath(); g.arc(40, 24, 2.5, 0, 7); g.fill(); }],
    bubble: [64, 64, g => { g.fillStyle = '#ffffff40'; g.strokeStyle = '#ffffffd0'; g.lineWidth = 3; g.beginPath(); g.arc(32, 32, 28, 0, 7); g.fill(); g.stroke(); g.lineWidth = 5; g.beginPath(); g.arc(32, 32, 18, 3.5, 4.5); g.stroke(); }],
    fish: [80, 48, g => { g.fillStyle = '#fff3d6'; g.beginPath(); g.ellipse(46, 24, 28, 17, 0, 0, 7); g.fill(); g.beginPath(); g.moveTo(24, 24); g.lineTo(3, 8); g.lineTo(3, 40); g.fill(); g.fillStyle = '#ffb48f'; g.fillRect(38, 9, 8, 30); g.fillStyle = '#3f6f8a'; g.beginPath(); g.arc(62, 20, 3.5, 0, 7); g.fill(); }],
    star: [32, 32, g => { g.fillStyle = '#fff6cf'; g.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, r = i % 2 ? 4 : 15; g.lineTo(16 + Math.cos(a) * r, 16 + Math.sin(a) * r); } g.fill(); }],
    moon: [150, 150, g => { g.fillStyle = '#fff3c9'; g.beginPath(); g.arc(75, 75, 52, 0, 7); g.fill(); g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.arc(98, 58, 46, 0, 7); g.fill(); }],
    glow: [48, 48, g => { const q = g.createRadialGradient(24, 24, 0, 24, 24, 24); q.addColorStop(0, '#fff7b0'); q.addColorStop(.2, '#ffe97acc'); q.addColorStop(1, '#ffe97a00'); g.fillStyle = q; g.fillRect(0, 0, 48, 48); }],
    balloon: [80, 120, g => { g.fillStyle = '#f9a08c'; g.beginPath(); g.ellipse(40, 40, 33, 36, 0, 0, 7); g.fill(); g.fillStyle = '#fff3dc'; g.beginPath(); g.ellipse(40, 40, 13, 36, 0, 0, 7); g.fill(); g.strokeStyle = '#a8795a'; g.lineWidth = 2; g.beginPath(); g.moveTo(18, 66); g.lineTo(31, 94); g.moveTo(62, 66); g.lineTo(49, 94); g.stroke(); g.fillStyle = '#b98457'; g.beginPath(); g.roundRect(29, 93, 22, 17, 4); g.fill(); }],
    isle: [260, 170, g => { g.fillStyle = '#b98f6b'; g.beginPath(); g.moveTo(18, 70); g.quadraticCurveTo(50, 116, 88, 118); g.quadraticCurveTo(116, 166, 150, 128); g.quadraticCurveTo(214, 120, 242, 70); g.fill(); g.fillStyle = '#93cf83'; g.beginPath(); g.ellipse(130, 70, 114, 25, 0, 0, 7); g.fill(); g.fillStyle = '#7d5a40'; g.fillRect(74, 38, 9, 32); g.fillRect(168, 44, 8, 28); g.fillStyle = '#6cb878'; for (const [x, y, r] of [[78, 28, 25], [60, 40, 15], [97, 41, 16], [172, 38, 18]]) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); } }],
    shadow: [256, 80, g => { g.scale(1, 80 / 256); const q = g.createRadialGradient(128, 128, 0, 128, 128, 128); q.addColorStop(0, '#2b334a66'); q.addColorStop(.55, '#2b334a30'); q.addColorStop(1, '#2b334a00'); g.fillStyle = q; g.fillRect(0, 0, 256, 256); }]
  },
  // [picture, how many, size, sideways speed, up or down speed, spin, sway, see-through]
  airs: {
    leaves: [['cloud', 3, .8, 7, 0, 0, 0, .5], ['leaf', 13, .75, 16, 27, .7, 24, .75]], clouds: [['cloud', 7, 1, 13, 0, 0, 3, .75], ['balloon', 2, .9, 5, -6, 0, 8, .85], ['gull', 4, 1, 30, 0, 0, 14, .9]],
    petals: [['cloud', 3, .8, 6, 0, 0, 0, .45], ['petal', 15, .75, 14, 24, .9, 26, .8], ['fly', 3, 1, 18, 0, 0, 34, .95]], bees: [['cloud', 3, .9, 7, 0, 0, 0, .6], ['fluff', 10, .8, 11, -13, 0, 18, .8], ['bee', 3, .85, 26, 0, 0, 30, .9]],
    bubbles: [['bubble', 16, .6, 0, -26, 0, 14, .8], ['fish', 5, .8, 24, 0, 0, 10, .55]], stars: [['star', 34, .5, 0, 0, 0, 0, 1], ['cloud', 3, .9, 6, 0, 0, 0, .13], ['glow', 9, .7, 6, -7, 0, 26, .9]]
  },
  set(theme) {
    if (theme === this.theme) return; this.theme = theme; const R = Math.random; this.items = [];
    const thin = this.W < 600 ? .75 : 1.15; for (const [k, n, size, vx, vy, vr, sway, a] of this.airs[theme]) for (let i = 0, m = Math.max(1, Math.round(n * thin)); i < m; i++) { const deep = .5 + R() * .6; this.items.push({ k, x: (i + R()) / m, y: k === 'cloud' ? .06 + R() * .75 : k === 'star' ? R() : (i * .618 + R() * .2) % 1, s: size * deep, vx: vx * deep, vy: vy * deep, vr: vr * (R() - .5) * 2, sway, a: a * (.6 + deep * .4), r: vr ? R() * 6 : 0, p: R() * 6.28, deep }); }
  },
  gust(x) { this.push = Math.max(-150, Math.min(150, this.push + x)); },
  draw(dt, yaw, floor, wide, still) {                                 // floor: where the crate's shadow falls, as a part of the height
    const { g, W, H } = this, s = still ? 0 : dt; this.t += s; const t = this.t; g.clearRect(0, 0, W, H); g.globalAlpha = 1;
    const put = (k, x, y, sx, sy, r, a) => { const q = this.art[k], p = this.pic(k, ...q); g.globalAlpha = Math.max(0, Math.min(1, a)); g.setTransform(Math.cos(r) * sx, Math.sin(r) * sx, -Math.sin(r) * sy, Math.cos(r) * sy, x, y); g.drawImage(p, -q[0] / 2, -q[1] / 2); }, wrap = (v, m, pad) => ((v + pad) % (m + pad * 2) + m + pad * 2) % (m + pad * 2) - pad, slide = d => -yaw * 46 * d;
    if (this.theme === 'bees') { g.setTransform(1, 0, 0, 1, W * .5, H * .44); g.rotate(t * .03); g.globalAlpha = .16; g.fillStyle = '#fff'; const R = Math.hypot(W, H); for (let i = 0; i < 9; i++) { g.rotate(Math.PI * 2 / 9); g.beginPath(); g.moveTo(0, 0); g.lineTo(R, -R * .16); g.lineTo(R, R * .16); g.fill(); } }
    if (this.theme === 'stars') { put('moon', W * .8 + slide(.12), H * .22, 1, 1, -.2, .95); const c = t % 9; if (c < .8 && !still) { const n = Math.floor(t / 9), x = W * ((n * .37) % .6 + c * .5), y = H * (.08 + (n * .23) % .25 + c * .16); g.setTransform(1, 0, 0, 1, x, y); g.globalAlpha = Math.sin(c / .8 * Math.PI) * .9; g.strokeStyle = '#fff'; g.lineWidth = 3; g.lineCap = 'round'; g.beginPath(); g.moveTo(0, 0); g.lineTo(-W * .13, -H * .042); g.stroke(); } }
    const k = Math.min(1.25, .5 + W / 1600), night = this.theme === 'stars' ? .4 : this.theme === 'bubbles' ? .35 : .62; for (const [x, y, z, d] of [[.1, .27, .62, .3], [.93, .42, .5, .25], [.06, .74, .8, .5], [.95, .82, .95, .6]]) put('isle', wrap(W * x + slide(d), W, 170), H * y + Math.sin(t * .5 + x * 9 + y * 5) * 7, z * k, z * k, 0, night);
    for (const o of this.items) {
      o.x += (o.vx + this.push * o.deep) * s / W; o.y += o.vy * s / H; o.r += o.vr * s; o.x = ((o.x + .15) % 1.3 + 1.3) % 1.3 - .15; o.y = ((o.y + .1) % 1.2 + 1.2) % 1.2 - .1;
      const w = Math.sin(t * .9 + o.p), x = wrap(o.x * W + slide(o.deep * .8) + (o.vy ? w * o.sway : 0), W, 130), y = o.y * H + (o.vy ? 0 : w * o.sway);
      if (o.k === 'gull') { const f = Math.sin(t * 6 + o.p) * 6; g.setTransform(o.s, 0, 0, o.s, x, y); g.globalAlpha = o.a; g.strokeStyle = '#fff'; g.lineWidth = 5; g.lineCap = 'round'; g.beginPath(); g.moveTo(-22, -f); g.quadraticCurveTo(-10, -12 - f * .3, 0, 0); g.quadraticCurveTo(10, -12 - f * .3, 22, -f); g.stroke(); }
      else if (o.k === 'fly') { const f = .35 + .65 * Math.abs(Math.sin(t * 7 + o.p)); for (const q of [-1, 1]) { const p = this.pic('wing', ...this.art.wing); g.setTransform(-q * f * o.s, 0, 0, o.s, x, y + w * 10); g.globalAlpha = o.a; g.drawImage(p, -29, -20); } }
      else if (o.k === 'star') put('star', o.x * W, o.y * H, o.s, o.s, 0, o.a * (.35 + .65 * Math.abs(Math.sin(t * .8 + o.p))));
      else if (o.k === 'glow') put('glow', x, y, o.s, o.s, 0, o.a * (.4 + .6 * Math.abs(Math.sin(t * 1.3 + o.p)))); else put(o.k, x, y, o.s, o.s, o.k === 'fish' || o.k === 'bee' ? w * .12 : o.r, o.a);
    }
    this.push *= Math.exp(-dt * 1.6); if (floor) put('shadow', W / 2, H * floor, wide / 256 * (1 + Math.sin(t * 1.1) * .02), wide / 256, 0, 1); g.setTransform(1, 0, 0, 1, 0, 0);
  }
};
