export type LangId = 'sk' | 'cs' | 'en' | 'pl' | 'hu' | 'uk';

export type LangSpec = {
  id: LangId;
  label: string;
  locale: string;
  html: string;
  name: string;
};

/** Locale JSON pack — kept loose; shape varies across six tongues. */
export type LocalePack = Record<string, any>;

export type ZoneId = 'forum' | 'basilica' | 'walls' | 'suburb' | 'spa' | 'town' | 'away' | 'off' | 'denied';

export type Zone = {
  id: string;
  latin?: string;
  lat?: number;
  lon?: number;
  r?: number;
  pin?: [number, number] | null;
  d?: number;
};
