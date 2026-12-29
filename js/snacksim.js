// Snack Snapper's physics. Fixed steps and no chance, so the same swipes at the same moments always give the same result.
// PACE: how fast the clock runs on screen. A puff blows for BLOW seconds and reaches NEAR above and below, so tapping a little early still works.
// def: { snack, ropes: [{ a: [x, y], len, gear: other length or 0 }], mush: [[x, y]], puff: [[x, y, way]], crit: [x, y], stars, plan: [[time, 'cut' | 'puff' | 'gear', which]] }
const SNACK = { W: 360, H: 620, R: 23, STEP: 1 / 120, G: 780, PACE: .72, NEAR: 85, BLOW: .45 };
class SnackSim {
  constructor(def) { this.def = def; [this.x, this.y] = def.snack; this.vx = this.vy = 0; this.t = 0; this.ropes = def.ropes.map(r => ({ x: r.a[0], y: r.a[1], len: r.len, to: r.len, a: r.len, b: r.gear || r.len, on: true })); this.got = def.stars ? def.stars.map(() => false) : []; this.end = null; this.boing = -1; this.taps = 0; this.wind = []; }
  act(k, i) {
    this.taps++; if (k === 'cut') { const r = this.ropes[i]; if (!r.on) return false; r.on = false; return true; } if (k === 'gear') { const r = this.ropes[i]; if (!r.on) return false; r.to = r.to === r.a ? r.b : r.a; return true; }
    this.wind.push({ i, t: SNACK.BLOW }); return true;
  }
  step() {
    if (this.end) return; const h = SNACK.STEP, R = SNACK.R; this.t += h; this.vy += SNACK.G * h; for (const w of this.wind) { w.t -= h; const [x, y, way] = this.def.puff[w.i], d = (this.x - x) * way; if (d > 0 && d < 250 && Math.abs(this.y - y) < SNACK.NEAR) { const go = 330 - this.vx * way; if (go > 0) this.vx += way * go * h * 11; this.vy -= 500 * h; } } if (this.wind.length) this.wind = this.wind.filter(w => w.t > 0); this.x += this.vx * h; this.y += this.vy * h;
    for (const r of this.ropes) if (r.to !== r.len) r.len += Math.max(-150 * h, Math.min(150 * h, r.to - r.len));
    for (let n = 0; n < 6; n++) for (const r of this.ropes) { if (!r.on) continue; const dx = this.x - r.x, dy = this.y - r.y, d = Math.hypot(dx, dy); if (d <= r.len) continue; const nx = dx / d, ny = dy / d, out = this.vx * nx + this.vy * ny; this.x = r.x + nx * r.len; this.y = r.y + ny * r.len; if (out > 0) { this.vx -= nx * out; this.vy -= ny * out; } }
    const k = this.ropes.filter(r => r.on).length > 1 ? .998 : .99995; this.vx *= k; this.vy *= k;
    if (this.x < 18 + R) { this.x = 18 + R; this.vx = Math.abs(this.vx) * .5; } if (this.x > SNACK.W - 18 - R) { this.x = SNACK.W - 18 - R; this.vx = -Math.abs(this.vx) * .5; }
    (this.def.mush || []).forEach(([x, y], i) => { const dx = this.x - x, dy = this.y - y, d = Math.hypot(dx, dy) || 1; if (d < R + 27) { const nx = dx / d, ny = dy / d, v = this.vx * nx + this.vy * ny; this.x = x + nx * (R + 27); this.y = y + ny * (R + 27); if (v < 0) { const kick = Math.max(430, -v * .85); this.vx += nx * (kick - v); this.vy += ny * (kick - v); this.boing = i; } } });
    (this.def.stars || []).forEach(([x, y], i) => { if (!this.got[i] && Math.hypot(this.x - x, this.y - y) < R + 15) this.got[i] = true; });
    if (Math.hypot(this.x - this.def.crit[0], this.y - this.def.crit[1]) < 48) this.end = 'fed'; else if (this.y > SNACK.H + 40) this.end = 'lost';
  }
}
if (typeof module !== 'undefined') module.exports = { SnackSim, SNACK };
