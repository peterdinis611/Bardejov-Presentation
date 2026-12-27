/* Collect Latin seals as the visitor crosses chapters — one dusk path, stamped. */

import { LANGS } from './lang';
import { canvasBlob, downloadBlob, drawPostcard } from './postcard';
import type { LangId } from './types';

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
const SHUT = 'bv-seals-shut';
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
    const arr = JSON.parse(raw) as unknown;
    if (!Array.isArray(arr)) return new Set();
    return new Set(arr.filter((id): id is SealId => SEAL_ORDER.includes(id as SealId)));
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
  getLang,
}: {
  $: (s: string, r?: ParentNode | Document | null) => HTMLElement | null;
  ui: (key: string) => string;
  fmt: (s: string, data?: Record<string, unknown>) => string;
  getLang: () => LangId;
}) {
  const rootEl = $('#seals');
  const listEl = $('#seals-list');
  const toast = $('#seals-toast');
  const shareBtn = $('#seals-share');
  const cardBtn = $('#seals-card');
  const toggleBtn = $('#seals-toggle');
  const toggleLab = $('#seals-toggle-lab');
  const countEl = $('#seals-count');
  const bodyEl = $('#seals-body');
  const ownedEl = $('#seals-owned');
  const mapEl = $('#seals-map');
  const mapPath = $('#seals-map-path');
  const mapLine = $('#seals-map-line');
  if (!rootEl || !listEl) {
    return {
      stampSection() {},
      stampPlace() {},
      stampDusk() {},
      setHereLive() {},
      noteWalk() {},
      refresh() {},
      count: () => 0,
    };
  }
  const root: HTMLElement = rootEl;
  const list: HTMLElement = listEl;

  const owned = loadSet();
  let toastTimer = 0;
  let quiet = true;
  let shut = false;
  let hereLive = false;
  let walkNotes = 0;
  try {
    shut = sessionStorage.getItem(SHUT) === '1';
  } catch {}

  function saveShut() {
    try {
      sessionStorage.setItem(SHUT, shut ? '1' : '0');
    } catch {}
  }

  function setShut(next: boolean) {
    shut = next;
    saveShut();
    paint();
    toggleBtn?.focus();
  }

  function activePath(): SealId[] {
    return SEAL_ORDER.filter((id) => owned.has(id));
  }

  function chapterCount(): number {
    return SEAL_ORDER.filter((id) => id !== 'vesper' && owned.has(id)).length;
  }

  function paintMap() {
    if (!mapEl || !mapPath || !mapLine) return;
    const path = activePath().filter((id) => id !== 'vesper');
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
    mapPath.replaceChildren();
    path.forEach((id) => {
      const [x, y] = MAP_XY[id];
      const c = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      c.setAttribute('cx', String(x));
      c.setAttribute('cy', String(y));
      c.setAttribute('r', '5');
      mapPath.appendChild(c);
    });
  }

  function paint() {
    list.replaceChildren();
    SEAL_ORDER.forEach((id) => {
      const li = document.createElement('li');
      const on = owned.has(id);
      li.className = on ? 'seal on' : 'seal';
      li.dataset.seal = id;
      li.title = LAT[id];
      li.setAttribute('aria-label', LAT[id]);
      if (on) li.setAttribute('aria-current', 'true');
      const mark = document.createElement('i');
      mark.setAttribute('aria-hidden', 'true');
      li.append(mark);
      list.appendChild(li);
    });
    const n = owned.size;
    const chapters = chapterCount();
    const lit = chapters > 0;
    root.classList.toggle('is-lit', lit);
    root.classList.toggle('is-full', chapters >= 6);
    root.classList.toggle('is-shut', lit && shut);
    root.hidden = !lit;
    if (bodyEl) bodyEl.hidden = shut;
    if (ownedEl) {
      ownedEl.textContent = activePath()
        .map((id) => LAT[id])
        .join(' · ');
    }
    const hint = $('#seals-hint');
    if (hint) {
      hint.hidden = chapters > 0;
      hint.textContent = hereLive ? ui('sealHintHere') : ui('sealHint');
    }
    if (shareBtn) {
      shareBtn.hidden = shut || n < 3;
      shareBtn.setAttribute('aria-label', ui('sealShare'));
    }
    if (cardBtn) {
      cardBtn.hidden = shut || n < 1;
      cardBtn.setAttribute('aria-label', ui('sealCardAria'));
    }
    if (countEl) countEl.textContent = String(n);
    if (toggleLab) toggleLab.textContent = ui('sealTitle');
    if (toggleBtn) {
      toggleBtn.setAttribute('aria-expanded', shut ? 'false' : 'true');
      toggleBtn.setAttribute('aria-label', shut ? ui('sealOpen') : ui('sealClose'));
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

  function stamp(id: SealId, silent = false) {
    if (owned.has(id)) return false;
    owned.add(id);
    saveSet(owned);
    if (id !== 'vesper') stampDusk();
    paint();
    if (!silent && !quiet) flash(LAT[id]);
    if (!silent && !quiet && owned.size >= 6) {
      window.setTimeout(() => {
        if (!toast) return;
        toast.textContent = ui('sealDone');
        toast.hidden = false;
        toast.classList.add('on');
      }, 400);
    }
    return true;
  }

  function maybeIter() {
    if (!hereLive) return;
    const places = SEAL_ORDER.filter(
      (id) => id !== 'vesper' && id !== 'iter' && owned.has(id)
    ).length;
    if (places >= 2 || walkNotes >= 2) stamp('iter');
  }

  function stampSection(secId: string) {
    if (hereLive) return;
    const id = FROM_SEC[secId];
    if (id) stamp(id);
  }

  function stampPlace(secId: string) {
    const id = FROM_SEC[secId];
    if (id) stamp(id);
    maybeIter();
  }

  function setHereLive(on: boolean) {
    const next = !!on;
    if (hereLive === next) return;
    hereLive = next;
    paint();
    if (!hereLive) stampPassed();
  }

  function noteWalk() {
    walkNotes += 1;
    maybeIter();
  }

  function stampDusk() {
    if (chapterCount() < 1) return;
    if (document.body.classList.contains('is-after-dusk')) stamp('vesper', true);
  }

  function stampPassed() {
    const cut = window.innerHeight * 0.42;
    Object.keys(FROM_SEC).forEach((id) => {
      const el = document.getElementById(id);
      if (!el) return;
      if (el.getBoundingClientRect().top < cut) stampSection(id);
    });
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
    if (hint) hint.textContent = hereLive ? ui('sealHintHere') : ui('sealHint');
    const mapCap = $('#seals-map-cap');
    if (mapCap) mapCap.textContent = ui('sealMapCap');
    if (shareBtn) {
      shareBtn.textContent = ui('sealShare');
      shareBtn.setAttribute('aria-label', ui('sealShare'));
    }
    if (cardBtn) {
      cardBtn.textContent = ui('sealCard');
      cardBtn.setAttribute('aria-label', ui('sealCardAria'));
    }
    paint();
  }

  async function sendCard() {
    const lang = getLang();
    const spec = LANGS.find((l) => l.id === lang);
    const canvas = await drawPostcard({
      title: ui('sealTitle'),
      cap: ui('sealMapCap'),
      locale: spec?.locale || 'sk-SK',
      owned: activePath(),
    });
    const blob = await canvasBlob(canvas);
    const file = new File([blob], 'bardejov-pecat-dna.png', { type: 'image/png' });
    const text = shareText();
    try {
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ title: ui('sealTitle'), text, files: [file] });
        return;
      }
    } catch (err: unknown) {
      if (err instanceof Error && err.name === 'AbortError') return;
    }
    downloadBlob(blob, 'bardejov-pecat-dna.png');
    if (toast) {
      toast.textContent = ui('sealCardSaved');
      toast.hidden = false;
      toast.classList.add('on');
      clearTimeout(toastTimer);
      toastTimer = window.setTimeout(() => {
        toast.classList.remove('on');
        toast.hidden = true;
      }, 2000);
    }
  }

  shareBtn?.addEventListener('click', () => {
    share();
  });

  cardBtn?.addEventListener('click', () => {
    sendCard().catch(() => {});
  });

  toggleBtn?.addEventListener('click', () => {
    setShut(!shut);
  });

  root.addEventListener('keydown', (e: KeyboardEvent) => {
    if (e.key !== 'Escape' || shut || root.hidden) return;
    e.stopPropagation();
    setShut(true);
  });

  const duskWatch = new MutationObserver(() => stampDusk());
  duskWatch.observe(document.body, { attributes: true, attributeFilter: ['class'] });

  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          const id = (entry.target as HTMLElement).id;
          if (id) stampSection(id);
        });
      },
      { threshold: [0.12, 0.28], rootMargin: '0px 0px -18% 0px' }
    );
    Object.keys(FROM_SEC).forEach((id) => {
      const el = document.getElementById(id);
      if (el) io.observe(el);
    });
  }

  let ticking = false;
  window.addEventListener(
    'scroll',
    () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        ticking = false;
        stampPassed();
      });
    },
    { passive: true }
  );

  refresh();
  stampDusk();
  stampPassed();
  window.setTimeout(() => {
    quiet = false;
  }, 900);

  return {
    stampSection,
    stampPlace,
    stampDusk,
    setHereLive,
    noteWalk,
    refresh,
    count: () => owned.size,
  };
}
