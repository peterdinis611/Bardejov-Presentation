/* Bardejov — dusk voices: pre-recorded MP3 when present, else Web Speech. */

import { prepareSpeech, speechPitch, speechRate } from './say';
import type { DomQuery, DomQueryAll, IterKey, LangId, LocalePack, VoiceKey } from './types';

const TTS_SKIP =
  /zarvox|whisper|bells|cellos|boing|bad news|good news|deranged|trinoids|organ|wobble|jester|princess|junior|albert|bahh|bubbles|superstar|kathy|fred|compact|novelty|pipe organ|reed|silence/i;
const TTS_PREF: Record<LangId, string[]> = {
  sk: ['laura', 'zuzana', 'google slovenčina', 'google slovensky', 'viktoria'],
  cs: ['iveta', 'zuzana', 'vlasta', 'google čeština'],
  en: ['daniel', 'serena', 'sonia', 'martha', 'google uk english', 'samantha', 'kate'],
  pl: ['zosia', 'zofia', 'google polski'],
  hu: ['tünde', 'tunde', 'noemi', 'google magyar'],
  uk: ['lesya', 'lesja', 'polina', 'google українська', 'google ukrainian'],
};

const ITER_VOICE: Record<IterKey, VoiceKey> = {
  '2h': 'iter2h',
  half: 'iterHalf',
  full: 'iterFull',
};

type SpeechDeps = {
  $: DomQuery;
  $$: DomQueryAll;
  duckDusk: (on: boolean) => void;
  getLang: () => LangId;
  locale: () => string;
  pack: () => LocalePack;
  fallbackPack: () => LocalePack;
  ui: (key: string) => string;
  goToId: (id: string) => void;
  isTouring: () => boolean;
  endTour: () => void;
  getIterKey: () => IterKey;
};

export function createSpeech({
  $,
  $$,
  duckDusk,
  getLang,
  locale,
  pack,
  fallbackPack,
  ui,
  goToId,
  isTouring,
  endTour,
  getIterKey,
}: SpeechDeps) {
  let ttsUtter: SpeechSynthesisUtterance | null = null;
  let ttsVoice: SpeechSynthesisVoice | null = null;
  let ttsVoiceLang = '';
  let ttsKey = '';
  let ttsKeep: ReturnType<typeof setInterval> | 0 = 0;
  let speakGen = 0;
  let pendingKey = '';
  let audioEl: HTMLAudioElement | null = null;
  const audioKnown = new Map();

  function clearTtsKeep() {
    if (ttsKeep) {
      clearInterval(ttsKeep);
      ttsKeep = 0;
    }
  }
  function stopAudio() {
    if (!audioEl) return;
    try {
      audioEl.pause();
      audioEl.removeAttribute('src');
      audioEl.load();
    } catch {}
    audioEl = null;
  }
  function stopSpeech() {
    speakGen += 1;
    pendingKey = '';
    ttsUtter = null;
    ttsKey = '';
    clearTtsKeep();
    stopAudio();
    duckDusk(false);
    try {
      window.speechSynthesis?.cancel();
    } catch {}
    syncSpeakButtons();
  }
  let voicesBound = false;
  function warmVoices() {
    const synth = window.speechSynthesis;
    if (!synth) return;
    synth.getVoices();
    if (!voicesBound) {
      voicesBound = true;
      synth.addEventListener('voiceschanged', () => {
        ttsVoice = null;
        ttsVoiceLang = '';
        synth.getVoices();
      });
    }
  }
  function scoreVoice(v: SpeechSynthesisVoice, loc: string, prefix: string, prefs: string[]) {
    const code = (v.lang || '').toLowerCase().replace('_', '-');
    const name = v.name || '';
    const low = name.toLowerCase();
    if (TTS_SKIP.test(name)) return -100;
    let s = -1;
    if (code === loc) s = 90;
    else if (code.startsWith(`${prefix}-`) || code === prefix) s = 55;
    else return -1;
    if (prefs.some((p: string) => low.includes(p))) s += 42;
    if (/neural|natural|premium|enhanced|online \(natural\)|siri/i.test(low)) s += 32;
    else if (/google|microsoft|apple/i.test(low)) s += 20;
    if (v.localService) s += 10;
    if (/compact|eloquence|novelty/i.test(low)) s -= 30;
    return s;
  }
  function pickVoice() {
    const synth = window.speechSynthesis;
    if (!synth) return null;
    const loc = locale().toLowerCase();
    if (ttsVoice && ttsVoiceLang === loc) return ttsVoice;
    const prefix = loc.slice(0, 2);
    const prefs = TTS_PREF[getLang()] || [];
    let best: SpeechSynthesisVoice | null = null;
    let bestScore = -1;
    synth.getVoices().forEach((v) => {
      const s = scoreVoice(v, loc, prefix, prefs);
      if (s > bestScore) {
        bestScore = s;
        best = v;
      }
    });
    ttsVoice = best;
    ttsVoiceLang = loc;
    return best;
  }
  function audioUrl(key: string) {
    return `${import.meta.env.BASE_URL}audio/${getLang()}-${key}.mp3`;
  }
  async function playAudio(key: string) {
    const cacheKey = `${getLang()}:${key}`;
    if (audioKnown.get(cacheKey) === false) return false;
    const url = audioUrl(key);
    if (audioKnown.get(cacheKey) !== true) {
      try {
        const ctrl =
          typeof AbortSignal !== 'undefined' && AbortSignal.timeout
            ? AbortSignal.timeout(500)
            : undefined;
        const res = await fetch(url, { method: 'HEAD', cache: 'force-cache', signal: ctrl });
        const type = (res.headers.get('content-type') || '').toLowerCase();
        // Vite SPA fallback serves index.html as 200 for missing files — reject non-audio.
        if (!res.ok || !type.includes('audio/')) {
          audioKnown.set(cacheKey, false);
          return false;
        }
      } catch {
        audioKnown.set(cacheKey, false);
        return false;
      }
      audioKnown.set(cacheKey, true);
    }
    return new Promise((resolve) => {
      const a = new Audio();
      a.preload = 'auto';
      let settled = false;
      const fail = () => {
        if (settled) return;
        settled = true;
        audioKnown.set(cacheKey, false);
        resolve(false);
      };
      const ok = () => {
        if (settled) return;
        settled = true;
        try {
          window.speechSynthesis?.cancel();
        } catch {}
        clearTtsKeep();
        stopAudio();
        audioEl = a;
        ttsUtter = null;
        ttsKey = key;
        const done = () => {
          if (audioEl !== a) return;
          audioEl = null;
          ttsKey = '';
          duckDusk(false);
          syncSpeakButtons();
        };
        a.addEventListener('ended', done, { once: true });
        a.addEventListener('error', done, { once: true });
        duckDusk(true);
        a.play()
          .then(() => {
            syncSpeakButtons();
            resolve(true);
          })
          .catch(fail);
      };
      a.addEventListener('canplaythrough', ok, { once: true });
      a.addEventListener('error', fail, { once: true });
      a.src = url;
      window.setTimeout(fail, 1200);
    });
  }
  function speakSynth(text: string, key: string) {
    if (!window.speechSynthesis) return;
    const lang = getLang();
    const line = prepareSpeech(text, lang);
    if (!line) return;
    const synth = window.speechSynthesis;
    if (!synth.getVoices().length) {
      warmVoices();
      const retry = () => {
        synth.removeEventListener('voiceschanged', retry);
        speakSynth(text, key);
      };
      synth.addEventListener('voiceschanged', retry);
      return;
    }
    try {
      synth.cancel();
      stopAudio();
      const u = new SpeechSynthesisUtterance(line);
      ttsUtter = u;
      ttsKey = key || '';
      const voice = pickVoice();
      if (voice) {
        u.voice = voice;
        u.lang = voice.lang;
      } else {
        u.lang = locale();
      }
      u.rate = speechRate(lang);
      u.pitch = speechPitch(lang);
      u.volume = 1;
      const done = () => {
        if (ttsUtter !== u) return;
        ttsUtter = null;
        ttsKey = '';
        clearTtsKeep();
        duckDusk(false);
        syncSpeakButtons();
      };
      u.onend = done;
      u.onerror = done;
      duckDusk(true);
      synth.speak(u);
      syncSpeakButtons();
      if (/Chrome|Chromium|Edg\//.test(navigator.userAgent)) {
        clearTtsKeep();
        ttsKeep = setInterval(() => {
          if (ttsUtter !== u || !synth.speaking) {
            clearTtsKeep();
            return;
          }
          synth.pause();
          synth.resume();
        }, 11000);
      }
    } catch {
      ttsKey = '';
      clearTtsKeep();
      syncSpeakButtons();
    }
  }
  async function speakLine(text: string, key: string) {
    const gen = ++speakGen;
    if (key) {
      const played = await playAudio(key);
      if (gen !== speakGen) return;
      if (played) return;
    }
    if (gen !== speakGen) return;
    speakSynth(text, key);
  }
  function syncSpeakButtons() {
    const onKey = ttsKey;
    $$('.nav-speak').forEach((b: Element) => {
      const on = !!(onKey && onKey === b.getAttribute('data-speak'));
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    const hear = $('#iter-hear');
    if (hear) {
      const iterKey = ITER_VOICE[getIterKey?.() || '2h'] || 'iter2h';
      const on = !!(onKey && onKey === iterKey);
      hear.classList.toggle('is-on', on);
      hear.setAttribute('aria-pressed', on ? 'true' : 'false');
      hear.textContent = ui(on ? 'hearIterStop' : 'hearIter');
    }
    labelSpeakButtons();
  }
  function labelSpeakButtons() {
    $$('.nav-speak').forEach((b: Element) => {
      const on = b.classList.contains('is-on');
      const name = b.previousElementSibling?.querySelector('[data-i18n]')?.textContent || '';
      const verb = ui(on ? 'navStop' : 'navPlay');
      b.setAttribute('aria-label', verb + (name ? ` — ${name}` : ''));
    });
  }
  async function speakChapter(id: string, scroll?: boolean) {
    if (!id) return;
    if (isTouring()) endTour();
    if ((ttsKey === id && (ttsUtter || audioEl)) || pendingKey === id) {
      stopSpeech();
      return;
    }
    pendingKey = id;
    if (scroll !== false) goToId(id.startsWith('iter') ? 'walk' : id);
    const text = pack().voice?.[id] || fallbackPack().voice?.[id] || '';
    await speakLine(text, id);
    if (pendingKey === id) pendingKey = '';
  }
  async function speakIter() {
    if (isTouring()) endTour();
    const iter = getIterKey?.() || '2h';
    const key = ITER_VOICE[iter] || 'iter2h';
    if ((ttsKey === key && (ttsUtter || audioEl)) || pendingKey === key) {
      stopSpeech();
      return;
    }
    pendingKey = key;
    goToId('walk');
    const text = pack().voice?.[key] || fallbackPack().voice?.[key] || pack().voice?.walk || '';
    await speakLine(text, key);
    if (pendingKey === key) pendingKey = '';
  }

  function resetVoice() {
    ttsVoice = null;
    ttsVoiceLang = '';
    audioKnown.clear();
  }

  return {
    speakLine,
    speakChapter,
    speakIter,
    stopSpeech,
    warmVoices,
    syncSpeakButtons,
    labelSpeakButtons,
    playingKey: () => ttsKey || pendingKey,
    resetVoice,
  };
}
