/* Register the square cache after first paint; take updates without a hard refresh. */

export function registerPwa() {
  if (!('serviceWorker' in navigator) || !window.isSecureContext) return;
  const url = `${import.meta.env.BASE_URL}sw.js`;
  const later =
    window.requestIdleCallback ||
    ((fn: IdleRequestCallback) => window.setTimeout(fn, 1200) as unknown as number);

  const hadController = !!navigator.serviceWorker.controller;
  let refreshing = false;

  later(() => {
    navigator.serviceWorker
      .register(url)
      .then((reg) => {
        reg.addEventListener('updatefound', () => {
          const next = reg.installing;
          if (!next) return;
          next.addEventListener('statechange', () => {
            if (next.state === 'installed' && navigator.serviceWorker.controller) {
              next.postMessage({ type: 'SKIP_WAITING' });
            }
          });
        });
      })
      .catch(() => {});

    navigator.serviceWorker.addEventListener('controllerchange', () => {
      /* Reload only on updates — not on the very first install. */
      if (!hadController || refreshing) return;
      refreshing = true;
      location.reload();
    });
  });
}
