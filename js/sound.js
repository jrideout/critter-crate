// Every sound is made on the spot, so there are no audio files.
const Sound = {
  on: true, ac: null, run: 0, last: 0,
  // Call from a tap: phones only allow sound that a tap started, and may lock it again after a while in the background.
  // Silent Mode on an iPhone mutes the game, on purpose. If the clock stands still although a tap woke it, the next tap starts afresh.
  wake() {
    if (!this.on && !(typeof Music !== 'undefined' && Music.on)) return;
    try { if (this.ac && (this.dead || this.ac.state === 'closed')) { const old = this.ac; this.ac = null; if (old.state !== 'closed') old.close().catch(() => {}); } this.dead = false; if (!this.ac) this.ac = new (window.AudioContext || window.webkitAudioContext)(); const a = this.ac, t = a.currentTime; if (a.state !== 'running') a.resume().catch(() => {}); clearTimeout(this.look); this.look = setTimeout(() => { this.dead = a === this.ac && !document.hidden && a.currentTime === t; }, 700); } catch (e) {}
  },
  note(f0, f1, len, type = 'sine', vol = .2, wait = 0) {
    if (!this.on || !this.ac) return; const a = this.ac, t = a.currentTime + wait, o = a.createOscillator(), g = a.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + len);
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .012); g.gain.exponentialRampToValueAtTime(.0001, t + len); o.connect(g).connect(a.destination); o.start(t); o.stop(t + len + .03);
  },
  go() { const n = performance.now(); this.run = n - this.last < 1600 ? Math.min(this.run + 1, 14) : 0; this.last = n; const f = 330 * Math.pow(2, [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26, 28, 31, 33][this.run] / 12); this.note(f, f * 1.5, .16, 'sine', .22); this.note(f * 2, f * 3.4, .12, 'triangle', .06, .03); },
  bump() { this.run = 0; this.note(170, 70, .16, 'triangle', .35); this.note(420, 260, .1, 'square', .04, .05); },
  bonk() { this.run = 0; this.note(150, 60, .2, 'triangle', .4); this.note(900, 500, .22, 'sine', .16, .1); this.note(760, 420, .25, 'sine', .14, .3); },
  yawn() { this.note(300, 520, .22, 'sine', .14); this.note(520, 260, .4, 'sine', .14, .2); },
  shy() { this.note(620, 760, .08, 'sine', .14); this.note(620, 720, .08, 'sine', .12, .12); },
  tick() { this.note(700, 900, .05, 'sine', .08); }, undo() { this.note(520, 300, .13, 'sine', .14); },
  squeak() { this.note(800, 1250, .1, 'sine', .15); this.note(1000, 1500, .1, 'sine', .13, .12); },
  hop(n) { const f = 392 * Math.pow(2, [0, 2, 4, 7, 9][n % 5] / 12 + Math.min(3, Math.floor(n / 5) * .5)); this.note(f, f * 1.06, .11, 'triangle', .13); },
  chord(n) { const b = 523 * Math.pow(2, Math.min(n, 10) / 12); [1, 1.26, 1.5, 2].forEach((q, i) => this.note(b * q, b * q, .28, 'triangle', .12, i * .05)); },
  chime(n) { [784, 988, 1175].slice(0, Math.max(1, n)).forEach((f, i) => this.note(f, f, .25, 'sine', .15, i * .07)); },
  cut() { this.note(1900, 500, .07, 'sawtooth', .06); this.note(330, 180, .14, 'triangle', .16, .02); }, puff() { this.note(240, 90, .25, 'sawtooth', .05); this.note(520, 200, .22, 'sine', .1); }, boing() { this.note(170, 520, .16, 'sine', .22); this.note(520, 260, .16, 'sine', .14, .13); },
  eat() { [0, .13, .26].forEach(w => this.note(260, 150, .08, 'square', .05, w)); this.note(660, 990, .2, 'sine', .16, .42); }, pop(k, c) { const f = 620 * Math.pow(2, -k / 7) * Math.pow(2, Math.min(c - 1, 8) / 6); this.note(f, f * 1.7, .12, 'sine', .22); this.note(f * 1.5, f * 2.2, .14, 'triangle', .1, .07); },
  sneeze() { this.note(300, 620, .35, 'sine', .15); this.note(900, 120, .3, 'sawtooth', .1, .42); },
  win() { [523, 659, 784, 1047, 1319].forEach((f, i) => { this.note(f, f, .32, 'triangle', .18, i * .11); this.note(f / 2, f / 2, .3, 'sine', .12, i * .11); }); this.note(1568, 1568, .7, 'triangle', .14, .6); },
  lose() { [392, 330, 262].forEach((f, i) => this.note(f, f * .97, .3, 'triangle', .16, i * .2)); }
};
for (const e of ['touchend', 'pointerup', 'click', 'keydown']) addEventListener(e, () => Sound.wake(), { capture: true, passive: true });
