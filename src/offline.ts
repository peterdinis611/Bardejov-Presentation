/* One-tap “pack of the day”: shell + hero + locale + current iter MP3 into Cache Storage. */

const CACHE = 'bv-dusk-4-pack';
const LANG_SHELL: Record<string, 1> = { en: 1, cs: 1, pl: 1, hu: 1, uk: 1 };
const ITER_VOICE: Record<string, string> = { '2h': 'iter2h', half: 'iterHalf', full: 'iterFull' };

export function createOfflinePack({
  $,
  ui,
  getLang,
  getIterKey,
}: {
  $: (s: string, r?: ParentNode | Document | null) => any;
  ui: (key: string) => string;
  getLang: () => string;
  getIterKey: () => string;
}) {
  const buttons = [$('#pack-btn'), $('#pack-btn-ticket')].filter(Boolean);
  if (!buttons.length || !('caches' in window)) {
    return { refresh() {} };
  }
  const btn = buttons[0];

  function urls() {
    const base = import.meta.env.BASE_URL || '/';
    const lang = getLang();
    const iter = ITER_VOICE[getIterKey()] || 'iter2h';
    const list = [
      `${base}`,
      `${base}index.html`,
      `${base}manifest.webmanifest`,
      `${base}assets/square-wide-800.avif`,
      `${base}assets/square-800.avif`,
      `${base}assets/basilica-800.avif`,
      `${base}assets/walls-800.avif`,
      `${base}assets/then-800.avif`,
      `${base}audio/${lang}-gate.mp3`,
      `${base}audio/${lang}-${iter}.mp3`,
    ];
    if (lang !== 'sk') list.push(`${base}locales/${lang}.json`);
    if (lang !== 'sk' && Object.hasOwn(LANG_SHELL, lang)) list.push(`${base}${lang}/`);
    return list;
  }

  function setState(kind: 'idle' | 'busy' | 'ok' | 'err') {
    const label =
      kind === 'busy'
        ? ui('packBusy')
        : kind === 'ok'
          ? ui('packDone')
          : kind === 'err'
            ? ui('packErr')
            : ui('packBtn');
    buttons.forEach((b) => {
      b.classList.toggle('is-busy', kind === 'busy');
      b.classList.toggle('is-done', kind === 'ok');
      b.disabled = kind === 'busy';
      b.textContent = label;
      b.setAttribute('aria-label', ui('packAria'));
    });
  }

  async function prepare() {
    setState('busy');
    try {
      const cache = await caches.open(CACHE);
      await Promise.all(
        urls().map(async (u) => {
          try {
            const res = await fetch(u, { cache: 'reload' });
            if (res.ok) await cache.put(u, res.clone());
          } catch {}
        })
      );
      setState('ok');
    } catch {
      setState('err');
    }
  }

  function refresh() {
    if (btn.classList.contains('is-busy')) {
      setState('busy');
      return;
    }
    setState(btn.classList.contains('is-done') ? 'ok' : 'idle');
  }

  buttons.forEach((b) => {
    b.addEventListener('click', () => {
      prepare();
    });
  });
  refresh();
  return { refresh, prepare };
}
