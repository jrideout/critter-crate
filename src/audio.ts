// Shared Web Audio context and lifecycle, kept separate so sound effects and music have no circular import.
type WebkitWindow = Window & { webkitAudioContext?: typeof AudioContext };

const checks: (() => boolean)[] = [];

export const Audio = {
  ac: null as AudioContext | null,
  dead: false,
  look: undefined as ReturnType<typeof setTimeout> | undefined,
  watch(fn: () => boolean) {
    checks.push(fn);
  },
  // Call from a tap: phones only allow sound that a tap started, and may lock it again after a while in the background.
  // Silent Mode on an iPhone mutes the game, on purpose. If the clock stands still although a tap woke it, the next tap starts afresh.
  wake() {
    if (!checks.some(f => f())) return;
    try {
      if (this.ac && (this.dead || this.ac.state === 'closed')) {
        const old = this.ac;
        this.ac = null;
        if (old.state !== 'closed') old.close().catch(() => {});
      }
      this.dead = false;
      if (!this.ac) {
        const Ctor = window.AudioContext || (window as WebkitWindow).webkitAudioContext;
        if (!Ctor) return;
        this.ac = new Ctor();
      }
      const a = this.ac,
        t = a.currentTime;
      if (a.state !== 'running') a.resume().catch(() => {});
      clearTimeout(this.look);
      this.look = setTimeout(() => {
        this.dead = a === this.ac && !document.hidden && a.currentTime === t;
      }, 700);
    } catch (e) {}
  }
};

if (typeof addEventListener === 'function')
  for (const e of ['touchend', 'pointerup', 'click', 'keydown']) addEventListener(e, () => Audio.wake(), { capture: true, passive: true });

if (typeof document !== 'undefined')
  document.addEventListener('visibilitychange', () => {
    const ac = Audio.ac;
    if (ac && ac.state !== 'closed') (document.hidden ? ac.suspend() : ac.resume()).catch(() => {});
  });
