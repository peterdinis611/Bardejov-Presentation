/* Collect Latin seals as the visitor crosses chapters — one dusk path, stamped. */

export const SEAL_ORDER = [
  'forum',
  'moenia',
  'memoria',
  'suburbium',
  'iter',
  'aquae',
  'vesper',
] as const;
export type SealId = (typeof SEAL_ORDER)[number];

const STORE = 'bv-seals';
const LAT: Record<SealId, string> = {
  forum: 'FORUM',
  moenia: 'MOENIA',
  memoria: 'MEMORIA',
  suburbium: 'SUBURBIUM',
  iter: 'ITER',
  aquae: 'AQUAE',
  vesper: 'VESPER',
};

/* Compact path nodes for the day-map SVG (viewBox 0 0 280 72). */
const MAP_XY: Record<SealId, [number, number]> = {
  forum: [24, 48],
  moenia: [64, 28],
  memoria: [108, 44],
  suburbium: [148, 56],
  iter: [188, 36],
  aquae: [232, 22],
  vesper: [264, 40],
};

const FROM_SEC: Record<string, SealId> = {
  gate: 'forum',
  pathways: 'moenia',
  lessons: 'memoria',
  annals: 'memoria',
  guilds: 'memoria',
  altars: 'memoria',
  suburb: 'suburbium',
  walk: 'iter',
  eternity: 'aquae',
};

function loadSet(): Set<SealId> {
  try {
    const raw = sessionStorage.getItem(STORE);
    if (!raw) return new Set();
    const arr = JSON.parse(raw);
    if (!Array.isArray(arr)) return new Set();
    return new Set(arr.filter((id): id is SealId => SEAL_ORDER.includes(id)));
  } catch {
    return new Set();
  }
}

function saveSet(set: Set<SealId>) {
  try {
    sessionStorage.setItem(STORE, JSON.stringify([...set]));
  } catch {}
}

export function createSeals({
  $,
  ui,
  fmt,
}: {
  $: (s: string, r?: ParentNode | Document | null) => any;
  ui: (key: string) => string;
  fmt: (s: string, data?: Record<string, unknown>) => string;
}) {
  const root = $('#seals');
  const list = $('#seals-list');
  const toast = $('#seals-toast');
  const shareBtn = $('#seals-share');
  const mapEl = $('#seals-map');
  const mapPath = $('#seals-map-path');
  const mapLine = $('#seals-map-line');
  if (!root || !list) {
    return { stampSection() {}, stampDusk() {}, refresh() {}, count: () => 0 };
  }

  const owned = loadSet();
  let toastTimer = 0;

  function activePath(): SealId[] {
    return SEAL_ORDER.filter((id) => owned.has(id));
  }

  function paintMap() {
    if (!mapEl || !mapPath || !mapLine) return;
    const path = activePath();
    const show = path.length >= 4;
    mapEl.hidden = !show;
    root.classList.toggle('has-map', show);
    if (!show) return;
    const d = path
      .map((id, i) => {
        const [x, y] = MAP_XY[id];
        return `${i ? 'L' : 'M'}${x} ${y}`;
      })
      .join(' ');
    mapLine.setAttribute('d', d);
    mapPath.innerHTML = path
      .map((id) => {
        const [x, y] = MAP_XY[id];
        return `<g transform="translate(${x} ${y})"><circle r="5"/><text y="14">${LAT[id]}</text></g>`;
      })
      .join('');
  }

  function paint() {
    list.innerHTML = '';
    SEAL_ORDER.forEach((id) => {
      const li = document.createElement('li');
      const on = owned.has(id);
      li.className = on ? 'seal on' : 'seal';
      li.setAttribute('data-seal', id);
      li.setAttribute('aria-pressed', on ? 'true' : 'false');
      li.innerHTML = `<b class="lat">${LAT[id]}</b>`;
      list.appendChild(li);
    });
    const n = owned.size;
    root.classList.toggle('is-lit', n > 0);
    root.classList.toggle('is-full', n >= 6);
    root.hidden = false;
    if (shareBtn) {
      shareBtn.hidden = n < 3;
      shareBtn.setAttribute('aria-label', ui('sealShare'));
    }
    paintMap();
  }

  function flash(lat: string) {
    if (!toast) return;
    toast.textContent = fmt(ui('sealToast'), { lat });
    toast.hidden = false;
    toast.classList.add('on');
    clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => {
      toast.classList.remove('on');
      toast.hidden = true;
    }, 2200);
  }

  function stamp(id: SealId) {
    if (owned.has(id)) return false;
    owned.add(id);
    saveSet(owned);
    paint();
    flash(LAT[id]);
    if (owned.size >= 6) {
      window.setTimeout(() => {
        if (!toast) return;
        toast.textContent = ui('sealDone');
        toast.hidden = false;
        toast.classList.add('on');
      }, 400);
    }
    return true;
  }

  function stampSection(secId: string) {
    const id = FROM_SEC[secId];
    if (id) stamp(id);
  }

  function stampDusk() {
    if (document.body.classList.contains('is-after-dusk')) stamp('vesper');
  }

  function shareText() {
    const seals = activePath()
      .map((id) => LAT[id])
      .join(' · ');
    if (owned.size >= 4) return fmt(ui('sealMapShare'), { seals });
    return fmt(ui('sealShareText'), { seals });
  }

  async function share() {
    const text = shareText();
    const url = location.href.split('#')[0];
    try {
      if (navigator.share) {
        await navigator.share({ title: ui('sealTitle'), text, url });
        return;
      }
    } catch {}
    try {
      await navigator.clipboard.writeText(`${text}\n${url}`);
      if (toast) {
        toast.textContent = ui('sealCopied');
        toast.hidden = false;
        toast.classList.add('on');
        clearTimeout(toastTimer);
        toastTimer = window.setTimeout(() => {
          toast.classList.remove('on');
          toast.hidden = true;
        }, 2000);
      }
    } catch {}
  }

  function refresh() {
    root.setAttribute('aria-label', ui('sealAria'));
    const title = $('#seals-title');
    if (title) title.textContent = ui('sealTitle');
    const hint = $('#seals-hint');
    if (hint) hint.textContent = ui('sealHint');
    const mapCap = $('#seals-map-cap');
    if (mapCap) mapCap.textContent = ui('sealMapCap');
    if (shareBtn) {
      shareBtn.textContent = ui('sealShare');
      shareBtn.setAttribute('aria-label', ui('sealShare'));
    }
    paint();
  }

  shareBtn?.addEventListener('click', () => {
    share();
  });

  const duskWatch = new MutationObserver(() => stampDusk());
  duskWatch.observe(document.body, { attributes: true, attributeFilter: ['class'] });

  refresh();
  stampDusk();

  return {
    stampSection,
    stampDusk,
    refresh,
    count: () => owned.size,
  };
}
