import type { ConsoleMessage, Page, Route } from '@playwright/test';

export const CHAPTERS = ['gate', 'pathways', 'lessons', 'suburb', 'eternity'] as const;
export type ChapterId = (typeof CHAPTERS)[number];

export const LANGS = ['sk', 'cs', 'en', 'pl', 'hu', 'uk'] as const;
export type LangId = (typeof LANGS)[number];

export const GATE_COPY: Record<LangId, RegExp> = {
  sk: /Radničné námestie/,
  cs: /Radniční náměstí/,
  en: /Town Hall Square/,
  pl: /Rynek Ratuszowy/,
  hu: /Városháza tér/,
  uk: /Ратушна площа/,
};

export const PLAY_LABEL: Record<LangId, RegExp> = {
  sk: /Prehrať kapitolu/,
  cs: /Přehrát kapitolu/,
  en: /Play chapter/,
  pl: /Odtwórz rozdział/,
  hu: /Fejezet lejátszása/,
  uk: /Відтворити розділ/,
};

export const STOP_LABEL: Record<LangId, RegExp> = {
  sk: /Zastaviť kapitolu/,
  cs: /Zastavit kapitolu/,
  en: /Stop chapter/,
  pl: /Zatrzymaj rozdział/,
  hu: /Fejezet leállítása/,
  uk: /Зупинити розділ/,
};

export type MockSpeechOptions = {
  deferVoices?: boolean;
  disable?: boolean;
};

export type FastBootOptions = {
  webgl?: boolean;
};

export type OpenSiteOptions = FastBootOptions & {
  reducedMotion?: boolean;
  weather?: Record<string, unknown>;
};

export type SpokenEntry = {
  text: string;
  lang: string;
  rate: number;
  voice: string;
};

export type TtsStats = {
  speak: number;
  cancel: number;
  pause: number;
  resume: number;
};

/** Payload serialized into the browser for `mockSpeech`. */
type MockSpeechInit = {
  deferVoices: boolean;
  disable: boolean;
};

type FastBootInit = {
  webgl: boolean;
};

/** Install a deterministic speechSynthesis before app boot. */
export async function mockSpeech(page: Page, opts: MockSpeechOptions = {}): Promise<void> {
  const init: MockSpeechInit = {
    deferVoices: !!opts.deferVoices,
    disable: !!opts.disable,
  };

  await page.addInitScript((payload: MockSpeechInit) => {
    type Entry = {
      text: string;
      lang: string;
      rate: number;
      voice: string;
    };
    type VoiceInfo = {
      name: string;
      lang: string;
      localService: boolean;
      default: boolean;
      voiceURI: string;
    };

    const spoken: Entry[] = [];
    const stats = { speak: 0, cancel: 0, pause: 0, resume: 0 };
    let current: FakeUtterance | null = null;
    let speaking = false;

    window.__ttsSpoken = spoken;
    window.__ttsStats = stats;
    window.__ttsFinish = () => {};
    window.__ttsReadyVoices = () => {};

    if (payload.disable) {
      Object.defineProperty(window, 'speechSynthesis', {
        configurable: true,
        get() {
          return undefined;
        },
      });
      return;
    }

    class FakeUtterance {
      text: string;
      lang: string;
      voice: VoiceInfo | null;
      rate: number;
      pitch: number;
      volume: number;
      onend: (() => void) | null;
      onerror: ((ev: { error: string }) => void) | null;

      constructor(text?: string) {
        this.text = String(text || '');
        this.lang = '';
        this.voice = null;
        this.rate = 1;
        this.pitch = 1;
        this.volume = 1;
        this.onend = null;
        this.onerror = null;
      }
    }

    const voices: VoiceInfo[] = [
      { name: 'Laura', lang: 'sk-SK', localService: true, default: true, voiceURI: 'sk' },
      { name: 'Zuzana', lang: 'cs-CZ', localService: true, default: false, voiceURI: 'cs' },
      { name: 'Daniel', lang: 'en-GB', localService: true, default: false, voiceURI: 'en' },
      { name: 'Zosia', lang: 'pl-PL', localService: true, default: false, voiceURI: 'pl' },
      { name: 'Tünde', lang: 'hu-HU', localService: true, default: false, voiceURI: 'hu' },
      { name: 'Lesya', lang: 'uk-UA', localService: true, default: false, voiceURI: 'uk' },
    ];

    let voicesReady = !payload.deferVoices;
    const voiceListeners: Array<() => void> = [];

    const synth = {
      pending: false,
      paused: false,
      get speaking(): boolean {
        return speaking;
      },
      getVoices(): VoiceInfo[] {
        return voicesReady ? voices : [];
      },
      speak(utterance: FakeUtterance): void {
        current = utterance;
        speaking = true;
        stats.speak += 1;
        spoken.push({
          text: utterance.text,
          lang: utterance.lang,
          rate: utterance.rate,
          voice: utterance.voice?.name || '',
        });
      },
      cancel(): void {
        stats.cancel += 1;
        const prev = current;
        current = null;
        speaking = false;
        if (prev?.onerror) prev.onerror({ error: 'interrupted' });
      },
      pause(): void {
        stats.pause += 1;
      },
      resume(): void {
        stats.resume += 1;
      },
      addEventListener(type: string, fn: () => void): void {
        if (type === 'voiceschanged') voiceListeners.push(fn);
      },
      removeEventListener(_type: string, fn: () => void): void {
        const i = voiceListeners.indexOf(fn);
        if (i >= 0) voiceListeners.splice(i, 1);
      },
    };

    Object.defineProperty(window, 'speechSynthesis', {
      configurable: true,
      enumerable: true,
      get() {
        return synth;
      },
    });
    window.SpeechSynthesisUtterance = FakeUtterance as unknown as typeof SpeechSynthesisUtterance;
    window.__ttsFinish = () => {
      const u = current;
      current = null;
      speaking = false;
      if (u?.onend) u.onend();
    };
    window.__ttsReadyVoices = () => {
      voicesReady = true;
      voiceListeners.slice().forEach((fn) => {
        fn();
      });
    };
  }, init);
}

/** Skip Google Fonts, weather, Three.js and boot delays unless a test needs WebGL. */
export async function installFastBoot(page: Page, opts: FastBootOptions = {}): Promise<void> {
  const init: FastBootInit = { webgl: !!opts.webgl };

  await page.addInitScript((payload: FastBootInit) => {
    Object.defineProperty(document, 'fonts', {
      configurable: true,
      value: {
        ready: Promise.resolve(),
        check: () => true,
        load: () => Promise.resolve([]),
      },
    });
    if (!payload.webgl) {
      const orig = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function getContext(
        this: HTMLCanvasElement,
        type: string,
        ...args: unknown[]
      ) {
        if (/webgl/i.test(String(type))) throw new Error('e2e: no webgl');
        return orig.call(this, type, ...(args as []));
      } as typeof HTMLCanvasElement.prototype.getContext;
    }
    const origTimeout = window.setTimeout.bind(window);
    window.setTimeout = ((fn: TimerHandler, ms?: number, ...rest: unknown[]) => {
      let delay = ms;
      if (delay === 100 || delay === 120 || delay === 200 || delay === 240 || delay === 280) {
        delay = 0;
      }
      return origTimeout(fn, delay, ...(rest as []));
    }) as typeof window.setTimeout;
    const origInterval = window.setInterval.bind(window);
    window.setInterval = ((fn: TimerHandler, ms?: number, ...rest: unknown[]) => {
      let delay = ms;
      if (typeof delay === 'number' && delay >= 10_000) delay = 20;
      return origInterval(fn, delay, ...(rest as []));
    }) as typeof window.setInterval;
  }, init);
}

export async function openSite(
  page: Page,
  path = '/?lang=sk',
  opts: OpenSiteOptions = {}
): Promise<void> {
  const motion: 'reduce' | 'no-preference' =
    opts.reducedMotion === false ? 'no-preference' : 'reduce';
  await installFastBoot(page, opts);
  await page.route(/fonts\.(googleapis|gstatic)\.com/, (route: Route) => route.abort());
  if (opts.weather) {
    const body = JSON.stringify(opts.weather);
    await page.route('https://api.open-meteo.com/**', (route: Route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body,
      })
    );
  } else {
    await page.route('https://api.open-meteo.com/**', (route: Route) => route.abort());
  }
  await page.route(/\/audio\/[^/?#]+\.mp3(?:\?.*)?$/i, (route: Route) => route.abort());
  await page.emulateMedia({ reducedMotion: motion });
  await page.goto(path);
  await page.locator('#pre').waitFor({ state: 'hidden', timeout: 8_000 });
}

export function spoken(page: Page): Promise<SpokenEntry[]> {
  return page.evaluate((): SpokenEntry[] => window.__ttsSpoken || []);
}

export function lastSpoken(page: Page): Promise<SpokenEntry | null> {
  return page.evaluate((): SpokenEntry | null => {
    const rows = window.__ttsSpoken || [];
    return rows[rows.length - 1] || null;
  });
}

export function ttsStats(page: Page): Promise<TtsStats> {
  return page.evaluate(
    (): TtsStats => window.__ttsStats || { speak: 0, cancel: 0, pause: 0, resume: 0 }
  );
}

export async function finishSpeech(page: Page): Promise<void> {
  await page.evaluate(() => {
    window.__ttsFinish?.();
  });
}

export function playingId(page: Page): Promise<string | null> {
  return page.evaluate((): string | null => {
    const on = document.querySelector('.nav-speak.is-on');
    return on ? on.getAttribute('data-speak') : null;
  });
}

export async function fireSpeak(page: Page, id: string): Promise<void> {
  const before = await page.evaluate((): number => (window.__ttsSpoken || []).length);
  await page.evaluate((speakId: string) => {
    const el = document.querySelector(`.nav-speak[data-speak="${speakId}"]`);
    if (el instanceof HTMLElement) el.click();
  }, id);
  await page.waitForFunction(
    (n: number) =>
      (window.__ttsSpoken || []).length > n || !document.querySelector('.nav-speak.is-on'),
    before,
    { timeout: 3_000 }
  );
}

export async function fireLang(page: Page, id: LangId): Promise<void> {
  await page.evaluate((langId: string) => {
    const el = document.querySelector(`#lingua-list [data-lang="${langId}"]`);
    if (el instanceof HTMLElement) el.click();
  }, id);
}

const IGNORE_CONSOLE =
  /webgl|three|WebGL|e2e: no webgl|net::ERR_FAILED|fonts\.(googleapis|gstatic)|Failed to load resource/i;

export function watchPageErrors(page: Page): string[] {
  const errors: string[] = [];
  const push = (msg: string): void => {
    if (!IGNORE_CONSOLE.test(msg)) errors.push(msg);
  };
  page.on('pageerror', (err: Error) => {
    push(String(err));
  });
  page.on('console', (msg: ConsoleMessage) => {
    if (msg.type() === 'error') push(msg.text());
  });
  return errors;
}
