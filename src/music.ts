// Soft background music, played note by note as you go, so there are no audio files. Each place in the game has its own tune:
// a slow chord under a music-box melody that repeats with small changes. bars: which chord of the scale each bar uses.
import { rng } from './rules';
import { Sound } from './sound';

interface Tune {
  root: number;
  bpm: number;
  beats: number;
  bars: number[];
  seed: number;
}
type Outlet = GainNode & { rest: AudioNode[] };
export type TuneName = 'home' | 'crate' | 'stacks' | 'snack' | 'trio' | 'drop' | 'meadow' | 'night';

export const Music = {
  on: true,
  name: undefined as TuneName | undefined,
  tune: null as Tune | null,
  notes: null as (number | null)[] | null,
  out: null as Outlet | null,
  at: 0,
  step: 0,
  timer: 0,
  TUNES: {
    home: { root: 60, bpm: 88, beats: 4, bars: [0, 5, 3, 4], seed: 3 },
    crate: { root: 55, bpm: 92, beats: 4, bars: [0, 3, 5, 4], seed: 11 },
    stacks: { root: 53, bpm: 86, beats: 4, bars: [0, 4, 5, 3], seed: 21 },
    snack: { root: 62, bpm: 104, beats: 4, bars: [0, 3, 0, 4], seed: 34 },
    trio: { root: 58, bpm: 80, beats: 4, bars: [0, 5, 1, 4], seed: 45 },
    drop: { root: 63, bpm: 76, beats: 3, bars: [0, 3, 0, 4], seed: 57 },
    meadow: { root: 60, bpm: 74, beats: 4, bars: [0, 2, 3, 0], seed: 68 },
    night: { root: 57, bpm: 60, beats: 3, bars: [0, 3, 5, 4], seed: 79 }
  } as Record<TuneName, Tune>,
  SCALE: [0, 2, 4, 5, 7, 9, 11],
  freq(root: number, deg: number) {
    return 440 * Math.pow(2, (root + this.SCALE[((deg % 7) + 7) % 7] + 12 * Math.floor(deg / 7) - 69) / 12);
  },
  // Eight bars of melody: a two-bar phrase, an answer, the phrase again, and an ending.
  write(t: Tune) {
    const R = rng(t.seed * 131 + 7),
      n = t.beats * 2,
      phrase = () =>
        Array.from({ length: n * 2 }, (_, i) =>
          i % n === 0 ? [0, 2, 4][Math.floor(R() * 3)] : R() < (i % 2 ? 0.28 : 0.62) ? [0, 1, 2, 4, 5, 7][Math.floor(R() * 6)] : null
        ),
      a = phrase(),
      b = phrase(),
      end = a.slice(0, n).concat(Array.from({ length: n }, (_, i) => (i === 0 ? 2 : i === 2 ? 1 : i === 4 ? 0 : null)));
    return [...a, ...b, ...a, ...end];
  },
  play(name: TuneName) {
    if (this.name === name) return;
    this.name = name;
    this.tune = this.TUNES[name];
    this.notes = this.tune && this.write(this.tune);
    this.step = 0;
    this.at = 0;
    this.fresh();
  },
  fresh() {
    // a new outlet for each tune; the old one fades away
    const ac = Sound.ac;
    if (this.out && this.out.context !== ac) this.out = null;
    if (this.out) {
      const o = this.out;
      o.gain.cancelScheduledValues(ac!.currentTime);
      o.gain.setTargetAtTime(0, ac!.currentTime, 0.35);
      setTimeout(() => {
        for (const q of [o, ...o.rest]) q.disconnect();
      }, 2500);
      this.out = null;
    }
    if (!ac || !this.on || !this.tune) return;
    const g = ac.createGain() as Outlet,
      d = ac.createDelay(1),
      f = ac.createGain(),
      lp = ac.createBiquadFilter();
    g.gain.value = 0;
    g.gain.setTargetAtTime(1, ac.currentTime, 0.8);
    d.delayTime.value = (60 / this.tune.bpm) * 0.75;
    f.gain.value = 0.26;
    lp.type = 'lowpass';
    lp.frequency.value = 2600;
    g.connect(lp);
    lp.connect(ac.destination);
    lp.connect(d);
    d.connect(f);
    f.connect(d);
    f.connect(ac.destination);
    g.rest = [lp, d, f];
    this.out = g;
    this.at = ac.currentTime + 0.25;
  },
  tone(f: number, t: number, len: number, type: OscillatorType, vol: number, soft: number) {
    const ac = Sound.ac!,
      o = ac.createOscillator(),
      g = ac.createGain();
    o.type = type;
    o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + soft);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g).connect(this.out!);
    o.start(t);
    o.stop(t + len + 0.05);
  },
  // Called often; lays down the notes for the next moment.
  tick() {
    const ac = Sound.ac;
    if (!this.on || !this.tune || !ac || ac.state !== 'running') return;
    if (!this.out || this.out.context !== ac) this.fresh();
    const t = this.tune,
      half = 30 / t.bpm,
      n = t.beats * 2;
    if (this.at < ac.currentTime - 0.5) this.at = ac.currentTime + 0.1;
    while (this.at < ac.currentTime + 0.4) {
      const i = this.step % this.notes!.length,
        bar = Math.floor(i / n),
        chord = t.bars[bar % t.bars.length],
        loop = Math.floor(this.step / this.notes!.length),
        beat = i % n,
        q = this.notes![i];
      if (beat === 0)
        for (const d of [0, 2, 4]) this.tone(this.freq(t.root - 12, chord + d), this.at, half * n * 1.05, 'sine', 0.028, 0.35);
      if (beat === 0) this.tone(this.freq(t.root - 24, chord), this.at, half * n * 0.8, 'triangle', 0.05, 0.03);
      if (beat % 2 === 0 && beat && loop % 4 !== 3)
        this.tone(this.freq(t.root, chord + [0, 2, 4, 2][(beat / 2) % 4]), this.at, 0.5, 'sine', 0.022, 0.01);
      if (q !== null && !(loop % 3 === 2 && i % 4 === 3)) {
        const f = this.freq(t.root + 12, chord + q),
          v = beat === 0 ? 0.05 : 0.036;
        this.tone(f, this.at, 1.1, 'sine', v, 0.006);
        this.tone(f * 3, this.at, 0.25, 'sine', v * 0.16, 0.004);
      }
      this.step++;
      this.at += half;
    }
  },
  set(v: boolean) {
    this.on = v;
    this.fresh();
  }
};
setInterval(() => {
  if (!document.hidden) Music.tick();
}, 120);
document.addEventListener('visibilitychange', () => {
  const ac = Sound.ac;
  if (ac && ac.state !== 'closed') (document.hidden ? ac.suspend() : ac.resume()).catch(() => {});
});
