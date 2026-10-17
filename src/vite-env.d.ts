/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SITE?: string;
  readonly VITE_SITE_URL?: string;
  readonly BASE_URL: string;
  readonly MODE: string;
  readonly DEV: boolean;
  readonly PROD: boolean;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

interface Window {
  __ttsSpoken?: Array<{ text: string; lang: string; rate: number; voice: string }>;
  __ttsStats?: { speak: number; cancel: number; pause: number; resume: number };
  __ttsFinish?: () => void;
  __ttsReadyVoices?: () => void;
  requestIdleCallback?: (
    callback: IdleRequestCallback,
    options?: IdleRequestOptions
  ) => number;
  cancelIdleCallback?: (handle: number) => void;
}
