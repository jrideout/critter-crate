// Keep a copy for playing offline, and look for a newer version each time the game is opened or brought back to the front.
let fresh = false;

const onTitle = () => document.body.dataset.s === 'title' && document.getElementById('veil')!.hidden;

// Only from the title screen, never during a game.
export function trySwap() {
  if (fresh && onTitle()) {
    fresh = false;
    location.reload();
  }
}

export function keepOffline() {
  if (!('serviceWorker' in navigator) || !import.meta.env.PROD) return;
  const sw = navigator.serviceWorker,
    had = !!sw.controller;
  sw.addEventListener('controllerchange', () => {
    if (had) {
      fresh = true;
      trySwap();
    }
  });
  sw.register('sw.js')
    .then(reg => {
      const ask = () => {
        if (!document.hidden) {
          reg.update().catch(() => {});
          trySwap();
        }
      };
      ask();
      document.addEventListener('visibilitychange', ask);
    })
    .catch(() => {});
}
