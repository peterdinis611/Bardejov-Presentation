/* Bardejov — day’s walk: lengths, weather, the ticket you send. */

import { metersBetween } from './here';
import type {
  DomQuery,
  DomQueryAll,
  FmtFn,
  IterKey,
  IterRouteData,
  IterRouteDef,
  LangId,
  LocalePack,
  UiFn,
  WxSnap,
  ZoneId,
} from './types';

export const ITERS: Record<IterKey, IterRouteDef> = {
  '2h': {
    cap: 'FORUM · 2 HORAE',
    path: 'M298 196 L298 98 L168 98',
    on: ['square', 'hall', 'basilica', 'walls'],
    ids: ['square', 'basilica', 'walls'],
  },
  half: {
    cap: 'MOENIA · DIES MEDIUS',
    path: 'M298 196 L298 98 L168 98 L132 360',
    on: ['square', 'hall', 'basilica', 'walls', 'suburb'],
    ids: ['hall', 'basilica', 'walls', 'synagogue'],
  },
  full: {
    cap: 'AQUAE · DIES TOTUS',
    path: 'M298 196 L298 98 L168 98 L132 360 M298 196 L478 90 L520 64',
    on: ['square', 'hall', 'basilica', 'walls', 'suburb', 'spa'],
    ids: ['hall', 'synagogue', 'square', 'spa'],
  },
};

export function isIter(key: string): key is IterKey {
  return Object.hasOwn(ITERS, key);
}

const STOP_MINS: Record<string, number> = {
  square: 5,
  hall: 8,
  basilica: 12,
  walls: 15,
  synagogue: 18,
  spa: 70,
  suburb: 18,
};

const STOP_MAP: Record<string, string> = {
  square: 'square',
  hall: 'hall',
  basilica: 'basilica',
  walls: 'walls',
  synagogue: 'suburb',
  spa: 'spa',
};

const HERE_ZONE_MAP: Partial<Record<ZoneId, string>> = {
  forum: 'square',
  basilica: 'basilica',
  walls: 'walls',
  suburb: 'synagogue',
  spa: 'spa',
};

const STOP_LL: Record<string, [number, number]> = {
  square: [49.29442, 21.27575],
  hall: [49.29452, 21.27568],
  basilica: [49.29518, 21.27595],
  walls: [49.29455, 21.27785],
  synagogue: [49.29185, 21.27355],
  spa: [49.32715, 21.2692],
};

const WALK_M_PER_MIN = 80;

function ownNum(table: Record<string, number>, key: string): number | undefined {
  return Object.hasOwn(table, key) ? table[key] : undefined;
}

function ownPair(
  table: Record<string, [number, number]>,
  key: string
): [number, number] | undefined {
  return Object.hasOwn(table, key) ? table[key] : undefined;
}

export type WalkDeps = {
  $: DomQuery;
  $$: DomQueryAll;
  pack: () => LocalePack;
  fallbackPack: () => LocalePack;
  fmt: FmtFn;
  ui: UiFn;
  getLang: () => LangId;
  getIterKey: () => IterKey;
  setIterKey: (k: IterKey) => void;
  getWxSnap: () => WxSnap;
  setWxSnap: (v: WxSnap) => void;
  openSheet: (id: string, compact?: boolean) => void;
  iterData: (key: IterKey) => IterRouteData;
  getHereFix?: () => { lat: number; lon: number } | null;
  onStopCheck?: () => void;
};

export function createWalk({
  $,
  $$,
  pack,
  fallbackPack,
  fmt,
  ui,
  getLang,
  getIterKey,
  setIterKey,
  getWxSnap,
  setWxSnap,
  openSheet,
  iterData,
  getHereFix,
  onStopCheck,
}: WalkDeps) {
  function hoursToday() {
    const h = pack().hours || fallbackPack().hours || {};
    const d = new Date();
    const day = d.getDay();
    const summer = d.getMonth() >= 4 && d.getMonth() <= 8;
    let bas = h.basWeek || '',
      basUntil = '16:00';
    if (day === 0) {
      bas = h.basSun || '';
      basUntil = '14:30';
    } else if (day === 6) {
      bas = h.basSat || '';
      basUntil = '15:00';
    }
    let hall = summer ? h.hallSummer || '' : h.hallWinter || '';
    const hallUntil = day === 1 ? '' : summer ? '16:30' : '16:00';
    if (day === 1) hall = h.hallMon || '';
    return { bas: bas + (h.basNote || ''), hall: hall, basUntil, hallUntil };
  }
  function parseClock(t: string) {
    const m = String(t || '').match(/(\d{1,2}):(\d{2})/);
    if (!m) return null;
    const d = new Date();
    d.setHours(Number(m[1]), Number(m[2]), 0, 0);
    return d.getTime();
  }
  function formatClock(ms: number) {
    const d = new Date(ms);
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    return `${hh}:${mm}`;
  }
  function lastTowerTime() {
    const hrs = hoursToday();
    if (!hrs.basUntil) return '';
    const basMs = parseClock(hrs.basUntil);
    if (!basMs) return hrs.basUntil;
    const wxSnap = getWxSnap();
    const sun = wxSnap?.sunset;
    if (sun && sun > 0) return formatClock(Math.min(basMs, sun));
    return hrs.basUntil;
  }
  function wxWord(code: number) {
    const w = pack().wx || fallbackPack().wx || {};
    if (code === 0) return w['0'];
    if (code <= 3) return w['3'];
    if (code <= 48) return w['48'];
    if (code <= 57) return w['57'];
    if (code <= 67) return w['67'];
    if (code <= 77) return w['77'];
    if (code <= 82) return w['82'];
    return w['99'];
  }
  function setWxLine(text: string) {
    $$('[data-wx]').forEach((el) => {
      el.textContent = text;
    });
  }
  function paintHoursAndWx() {
    const hrs = hoursToday();
    const hallEl = $('#hrs-hall');
    const basEl = $('#hrs-bas');
    if (hallEl) hallEl.textContent = hrs.hall;
    if (basEl) basEl.textContent = hrs.bas;
    const wx = pack().wx || {};
    const basBit = hrs.basUntil ? fmt(wx.basOpen, { t: hrs.basUntil }) : wx.basLiturgy || '';
    const hallBit = hrs.hallUntil ? fmt(wx.hallUntil, { t: hrs.hallUntil }) : wx.hallClosed || '';
    const wxSnap = getWxSnap();
    if (wxSnap)
      setWxLine(fmt(wx.today, { t: wxSnap.t, w: wxWord(wxSnap.code), bas: basBit, hall: hallBit }));
    else setWxLine(fmt(wx.dusk, { bas: basBit, hall: hallBit }) || ui('wxFallback'));
    paintDuskHint();
    paintLightCalendar();
    paintDuskMode();
    paintNowGo();
    paintNextStop();
  }
  function isWet(code: number | undefined) {
    if (code == null) return false;
    return (code >= 51 && code <= 67) || (code >= 71 && code <= 77) || code >= 80;
  }
  function paintDuskHint() {
    const wx = pack().wx || fallbackPack().wx || {};
    const wxSnap = getWxSnap();
    let line = '';
    let minsLeft = null;
    if (wxSnap && isWet(wxSnap.code)) line = wx.duskRain || '';
    else if (wxSnap?.sunset) {
      minsLeft = Math.round((wxSnap.sunset - Date.now()) / 60000);
      if (minsLeft <= 0) line = wx.duskDown || '';
      else if (minsLeft <= 90) line = fmt(wx.duskTower, { m: String(minsLeft) });
      else line = wx.duskLong || '';
    }
    $$('.dusk-hint').forEach((el) => {
      el.hidden = !line;
      el.textContent = line;
    });
    paintVesperBar(minsLeft, !!(wxSnap && isWet(wxSnap.code)));
  }

  function paintVesperBar(minsLeft: number | null, wet: boolean) {
    const bar = $('#vesper-bar');
    if (!bar) return;
    const fill = $('#vesper-fill');
    const label = $('#vesper-label');
    const after = document.body.classList.contains('is-after-dusk');
    let show = false;
    let text = '';
    let pct = 0;
    if (wet) {
      show = true;
      text = ui('vesperWet');
      pct = 100;
      bar.classList.add('is-wet');
    } else if (after) {
      show = true;
      text = ui('vesperDown');
      pct = 100;
      bar.classList.remove('is-wet');
      bar.classList.add('is-down');
    } else if (minsLeft != null && minsLeft > 0 && minsLeft <= 120) {
      show = true;
      text = fmt(ui('vesperLeft'), { m: String(minsLeft) });
      pct = Math.max(4, Math.min(100, Math.round((1 - minsLeft / 120) * 100)));
      bar.classList.remove('is-wet', 'is-down');
      bar.classList.toggle('is-near', minsLeft <= 45);
    } else {
      bar.classList.remove('is-wet', 'is-down', 'is-near');
    }
    bar.hidden = !show;
    if (label) label.textContent = text;
    if (fill) fill.style.width = `${pct}%`;
    document.body.classList.toggle(
      'is-vesper-near',
      !!(show && minsLeft != null && minsLeft <= 45 && !after && !wet)
    );
  }

  function paintNowGo() {
    const wx = pack().wx || fallbackPack().wx || {};
    const wxSnap = getWxSnap();
    const hrs = hoursToday();
    const after = !!(wxSnap?.sunset && Date.now() >= wxSnap.sunset);
    const wet = wxSnap && isWet(wxSnap.code);
    const mins = wxSnap?.sunset ? Math.round((wxSnap.sunset - Date.now()) / 60000) : 999;
    let key = 'nowPlaza';
    if (wet) key = 'nowIndoor';
    else if (after) key = 'nowSuburb';
    else if (mins <= 50 && hrs.basUntil) key = 'nowTower';
    else if (mins > 90 && hrs.hallUntil) key = 'nowHall';
    else if (mins <= 90) key = 'nowWalls';
    const line = wx[key] || ui(key) || '';
    $$('#now-go, [data-now-go]').forEach((el) => {
      el.hidden = !line;
      el.textContent = line;
    });
  }
  function paintNextStop() {
    const nodes = $$('#next-stop, [data-next-stop]');
    if (!nodes.length) return;
    const fix = getHereFix?.() ?? null;
    const stops = $$('#stops li[data-place]');
    if (!fix || !stops.length) {
      nodes.forEach((el) => {
        el.hidden = true;
        el.textContent = '';
      });
      return;
    }
    const next = stops.find((li) => !li.classList.contains('is-done'));
    let line = '';
    if (!next) line = ui('nextStopDone');
    else {
      const place = next.getAttribute('data-place') || '';
      const ll = ownPair(STOP_LL, place);
      const name = (next.querySelector('b')?.textContent || place).trim();
      const meters = ll ? metersBetween(fix.lat, fix.lon, ll[0], ll[1]) : 0;
      const mins = Math.max(1, Math.round(meters / WALK_M_PER_MIN));
      line = fmt(ui('nextStop'), { place: name, m: String(mins) });
    }
    nodes.forEach((el) => {
      el.hidden = !line;
      el.textContent = line;
    });
  }
  function paintLightCalendar() {
    const wx = pack().wx || fallbackPack().wx || {};
    const hrs = hoursToday();
    const t = lastTowerTime();
    const ticket = t ? fmt(wx.lightTower, { t }) : '';
    const ticketEl = $('#light-tower');
    if (ticketEl) {
      ticketEl.hidden = !ticket;
      ticketEl.textContent = ticket;
    }
    const hero = $('#hero-light');
    if (!hero) return;
    const now = Date.now();
    const basMs = parseClock(hrs.basUntil);
    const towerMs = t ? parseClock(t) : null;
    const basOpen = !!(basMs && now < basMs);
    const towerOpen = !!(towerMs && now < towerMs);
    let line = '';
    if (!basOpen) line = ui('heroBasShut');
    else if (towerOpen && t) line = fmt(ui('heroTowerOpen'), { t, u: hrs.basUntil });
    else line = fmt(ui('heroTowerShut'), { u: hrs.basUntil });
    hero.hidden = !line;
    hero.textContent = line;
  }
  function paintDuskMode() {
    const wxSnap = getWxSnap();
    const after = !!(wxSnap?.sunset && Date.now() >= wxSnap.sunset);
    document.body.classList.toggle('is-after-dusk', after);
    for (let i = 0; i < 5; i++) {
      const chip = $(`.chip[data-chip="${i}"]`);
      if (!chip) continue;
      const t = chip.querySelector('b[data-i18n]');
      const p = chip.querySelector('p[data-i18n]');
      if (t) {
        t.setAttribute('data-i18n', after ? `chipDusk${i}t` : `chip${i}t`);
        t.textContent = ui(after ? `chipDusk${i}t` : `chip${i}t`);
      }
      if (p) {
        p.setAttribute('data-i18n', after ? `chipDusk${i}p` : `chip${i}p`);
        p.textContent = ui(after ? `chipDusk${i}p` : `chip${i}p`);
      }
    }
  }
  function loadWeather() {
    paintHoursAndWx();
    fetch(
      'https://api.open-meteo.com/v1/forecast?latitude=49.2944&longitude=21.2758&current=temperature_2m,weather_code&daily=sunset&forecast_days=1&timezone=Europe%2FBratislava'
    )
      .then((r) => r.json())
      .then((j) => {
        const sun = j.daily?.sunset?.[0];
        setWxSnap({
          t: Math.round(j.current.temperature_2m),
          code: j.current.weather_code,
          sunset: sun ? Date.parse(sun) : 0,
        });
        paintHoursAndWx();
      })
      .catch(() => {
        setWxSnap(null);
        paintHoursAndWx();
      });
  }

  function iterFromQuery(): IterKey {
    const key = new URLSearchParams(location.search).get('iter');
    return key && isIter(key) ? key : '2h';
  }
  function walkSearch() {
    const next = new URLSearchParams();
    next.set('iter', getIterKey());
    next.set('lang', getLang());
    for (const [k, v] of new URLSearchParams(location.search)) {
      if (k !== 'iter' && k !== 'lang') next.append(k, v);
    }
    return next;
  }
  function walkHref() {
    const u = new URL(location.href);
    return `${u.pathname}?${walkSearch()}#walk`;
  }
  function syncWalkQuery() {
    const u = new URL(location.href);
    const next = `${u.pathname}?${walkSearch()}${u.hash}`;
    if (`${location.pathname}${location.search}${location.hash}` !== next) {
      history.replaceState(null, '', next);
    }
  }
  async function shareIter() {
    const btn = $('#iter-share');
    const url = `${location.origin}${walkHref()}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: ui('walkH'), text: ui('shareIter'), url });
        if (btn) {
          btn.textContent = ui('shareSent');
          btn.classList.add('is-done');
        }
        return;
      }
    } catch (err: unknown) {
      if (err instanceof Error && err.name === 'AbortError') return;
    }
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      history.replaceState(null, '', walkHref());
    }
    if (btn) {
      btn.textContent = ui('shareCopied');
      btn.classList.add('is-done');
    }
  }
  function clearPlanFocus() {
    $$('#plan [data-stop]').forEach((g) => {
      g.classList.remove('is-focus');
    });
    $$('#stops li').forEach((li) => {
      li.classList.remove('is-focus');
    });
    const tip = $('#plan-tip');
    if (tip) {
      tip.hidden = true;
      tip.textContent = '';
    }
  }
  function focusStop(place: string | null) {
    if (!place) return;
    clearPlanFocus();
    const stop = (Object.hasOwn(STOP_MAP, place) ? STOP_MAP[place] : '') || place;
    $$('#plan [data-stop]').forEach((g) => {
      const on = g.getAttribute('data-place') === place || g.getAttribute('data-stop') === stop;
      g.classList.toggle('is-focus', on);
    });
    $$('#stops li').forEach((li) => {
      li.classList.toggle('is-focus', li.getAttribute('data-place') === place);
    });
    const mins = ownNum(STOP_MINS, place) ?? ownNum(STOP_MINS, stop) ?? 10;
    const tip = $('#plan-tip');
    if (tip) {
      tip.hidden = false;
      tip.textContent = fmt(ui('planTip'), { m: String(mins) });
    }
  }
  function setIter(key: IterKey) {
    setIterKey(key);
    const data = iterData(key);
    const path = $('#plan-path');
    const cap = $('#plan-cap');
    const list = $('#stops');
    if (path) path.setAttribute('d', data.path);
    if (cap) cap.textContent = data.cap;
    $$('#plan [data-stop]').forEach((g) => {
      const stopId = g.getAttribute('data-stop');
      g.classList.toggle('is-off', stopId ? data.on.indexOf(stopId) === -1 : true);
    });
    clearPlanFocus();
    if (list) {
      list.replaceChildren(
        ...data.stops.map((s: IterRouteData['stops'][number]) => {
          const place = s[2] || '';
          const minsKey = place === 'synagogue' ? 'suburb' : place;
          const mins = place ? (ownNum(STOP_MINS, place) ?? ownNum(STOP_MINS, minsKey) ?? 10) : '';
          const li = document.createElement('li');
          li.className = 'stop-row';
          if (place) {
            li.setAttribute('data-place', place);
            li.setAttribute('data-cursor', '');
          }
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'stop-check';
          btn.setAttribute('data-check', place);
          btn.setAttribute('aria-pressed', 'false');
          btn.title = ui('stopCheck');
          const copy = document.createElement('div');
          const title = document.createElement('b');
          title.textContent = s[0];
          const detail = document.createElement('span');
          detail.textContent = s[1];
          copy.append(title, detail);
          li.append(btn, copy);
          if (mins) {
            const mark = document.createElement('i');
            mark.className = 'stop-mins';
            mark.textContent = `${mins}′`;
            li.append(mark);
          }
          return li;
        })
      );
      $$('#stops [data-place]').forEach((el) => {
        el.addEventListener('click', (ev: MouseEvent) => {
          if ((ev.target as HTMLElement)?.closest?.('[data-check]')) return;
          const place = el.getAttribute('data-place');
          focusStop(place);
          if (place) openSheet(place);
        });
      });
      $$('#stops [data-check]').forEach((btn) => {
        btn.addEventListener('click', (ev: MouseEvent) => {
          ev.stopPropagation();
          const place = btn.getAttribute('data-check');
          if (!place) return;
          const on = btn.getAttribute('aria-pressed') === 'true';
          btn.setAttribute('aria-pressed', on ? 'false' : 'true');
          btn.closest('li')?.classList.toggle('is-done', !on);
          try {
            const raw = JSON.parse(sessionStorage.getItem('bv-stops') || '{}') as unknown;
            if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return;
            (raw as Record<string, boolean>)[`${getIterKey()}:${place}`] = !on;
            sessionStorage.setItem('bv-stops', JSON.stringify(raw));
          } catch {}
          paintNextStop();
          if (!on) onStopCheck?.();
        });
        try {
          const raw = JSON.parse(sessionStorage.getItem('bv-stops') || '{}') as unknown;
          const place = btn.getAttribute('data-check');
          if (
            place &&
            raw &&
            typeof raw === 'object' &&
            !Array.isArray(raw) &&
            Object.hasOwn(raw, `${getIterKey()}:${place}`) &&
            (raw as Record<string, unknown>)[`${getIterKey()}:${place}`]
          ) {
            btn.setAttribute('aria-pressed', 'true');
            btn.closest('li')?.classList.add('is-done');
          }
        } catch {}
      });
    }
    $$('.itab').forEach((b) => {
      const on = b.getAttribute('data-iter') === key;
      b.classList.toggle('on', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    const share = $('#iter-share');
    if (share) {
      share.classList.remove('is-done');
      share.textContent = ui('shareIter');
    }
    const hear = $('#iter-hear');
    if (hear && !hear.classList.contains('is-on')) hear.textContent = ui('hearIter');
    paintNextStop();
    syncWalkQuery();
  }

  function markHereStop(zoneId: ZoneId | string) {
    const place = Object.hasOwn(HERE_ZONE_MAP, zoneId)
      ? HERE_ZONE_MAP[zoneId as ZoneId]
      : undefined;
    if (!place) return;
    $$('#stops [data-place]').forEach((li) => {
      li.classList.toggle('is-here', li.getAttribute('data-place') === place);
    });
    paintNextStop();
  }

  return {
    hoursToday,
    paintHoursAndWx,
    paintDuskHint,
    paintDuskMode,
    paintNowGo,
    paintNextStop,
    paintVesperBar,
    loadWeather,
    iterFromQuery,
    walkHref,
    syncWalkQuery,
    shareIter,
    setIter,
    focusStop,
    clearPlanFocus,
    markHereStop,
  };
}
