// Keep a copy for playing offline, and look for a newer version each time the game is opened or brought back to the front.
export function keepOffline() {
  if (!('serviceWorker' in navigator) || !import.meta.env.PROD) return;
  const sw = navigator.serviceWorker,
    had = !!sw.controller,
    onTitle = () => document.body.dataset.s === 'title' && document.getElementById('veil')!.hidden;
  let fresh = false;
  // Only from the title screen, never during a game.
  const swap = () => {
    if (fresh && onTitle()) {
      fresh = false;
      location.reload();
    }
  };
  sw.addEventListener('controllerchange', () => {
    if (had) {
      fresh = true;
      swap();
    }
  });
  sw.register('sw.js')
    .then(reg => {
      const ask = () => {
        if (!document.hidden) {
          reg.update().catch(() => {});
          swap();
        }
      };
      ask();
      document.addEventListener('visibilitychange', ask);
    })
    .catch(() => {});
}
