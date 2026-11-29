export {};

declare global {
  interface Window {
    __ttsSpoken?: Array<{
      text: string;
      lang: string;
      rate: number;
      voice: string;
    }>;
    __ttsStats?: {
      speak: number;
      cancel: number;
      pause: number;
      resume: number;
    };
    __ttsFinish?: () => void;
    __ttsReadyVoices?: () => void;
  }
}
