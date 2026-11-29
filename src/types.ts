/** Shared domain types for the Bardejov dusk walk. */

export type LangId = 'sk' | 'cs' | 'en' | 'pl' | 'hu' | 'uk';

export type LangSpec = {
  id: LangId;
  label: string;
  locale: string;
  html: string;
  name: string;
};

export type IterKey = '2h' | 'half' | 'full';

export type PlaceId =
  | 'square'
  | 'hall'
  | 'basilica'
  | 'walls'
  | 'synagogue'
  | 'mikve'
  | 'midrash'
  | 'spa'
  | '2000'
  | 'nativity';

export type GuildId =
  | 'weavers'
  | 'potters'
  | 'tailors'
  | 'carpenters'
  | 'masons'
  | 'furriers'
  | 'gold'
  | 'sieves'
  | 'farmers';

export type AltarId =
  | 'andrew'
  | 'barbara'
  | 'elisabeth'
  | 'ann'
  | 'mager'
  | 'cross'
  | 'pieta'
  | 'apollonia'
  | 'nativity'
  | 'erasmus'
  | 'sorrows';

export type CatalogId = PlaceId | GuildId | AltarId | string;

export type CatalogEntry = {
  title: string;
  lead?: string;
  body?: string;
  mins?: string;
  how?: string;
  access?: string;
  year?: string;
  lat?: string;
  photo?: string;
};

export type TourBeat = {
  title: string;
  k?: string;
  lat?: string;
};

/** Locale JSON rows are inferred as string[]; merged routes use a fixed triple. */
export type LocaleIterRow = string[];

export type IterStop = [string, string, string?];

/** Optional metadata wrapper when iters are not plain stop rows (locales use rows only). */
export type IterPack = {
  title?: string;
  lead?: string;
  cap?: string;
  stops?: IterStop[];
};

export type LocaleIters = Partial<Record<IterKey, LocaleIterRow[]>>;

export type IterRouteDef = {
  cap: string;
  path: string;
  on: string[];
  ids: string[];
};

export type IterRouteData = IterRouteDef & {
  stops: IterStop[];
};

export type AssetStub = {
  lat: string;
  year: string;
  photo: string;
};

export type CatalogView = AssetStub & CatalogEntry;

export type TourCamStep = {
  at: number;
  p: [number, number, number];
  t: [number, number, number];
  fov: number;
  lat: string;
};

export type TourStepView = TourCamStep & TourBeat;

export type ScrollStripState = {
  x: number;
  user: number;
  primed: boolean;
  root: HTMLElement | null;
  track: HTMLElement | null;
  moved: number;
  drift: boolean;
  sways: HTMLElement[] | null;
  gust: Float32Array | null;
  aim: Float32Array | null;
  hot: number;
};

export type VoiceKey =
  | 'top'
  | 'gate'
  | 'pathways'
  | 'lessons'
  | 'suburb'
  | 'walk'
  | 'eternity'
  | 'iter2h'
  | 'iterHalf'
  | 'iterFull';

export type MetaPack = {
  title?: string;
  description?: string;
  keywords?: string;
  imageAlt?: string;
  siteName?: string;
  places?: string[];
};

export type HoursPack = {
  basWeek?: string;
  basSun?: string;
  basSat?: string;
  basNote?: string;
  hallSummer?: string;
  hallWinter?: string;
  hallMon?: string;
};

export type WxPack = Record<string, string>;

/** Locale JSON pack — structured enough for strict callers, open for extras. */
export type LocalePack = {
  meta?: MetaPack;
  ui: Record<string, string>;
  cat?: Record<string, CatalogEntry>;
  voice?: Partial<Record<VoiceKey, string>> & Record<string, string>;
  hints?: string[];
  tour?: TourBeat[];
  iters?: LocaleIters;
  wx?: WxPack;
  hours?: HoursPack;
  [key: string]: unknown;
};

export type ZoneId =
  | 'forum'
  | 'basilica'
  | 'walls'
  | 'suburb'
  | 'spa'
  | 'town'
  | 'away'
  | 'off'
  | 'denied';

export type Zone = {
  id: string;
  latin?: string;
  lat?: number;
  lon?: number;
  r?: number;
  pin?: [number, number] | null;
  d?: number;
};

export type WxSnap = {
  t: number;
  code: number;
  sunset: number;
} | null;

export type CamPose = {
  p: [number, number, number];
  t: [number, number, number];
  fov: number;
};

export type FmtFn = (s: string, data?: Record<string, unknown>) => string;
export type UiFn = (key: string) => string;

export type DomQuery = {
  <E extends HTMLElement = HTMLElement>(s: string, r?: ParentNode | Document | null): E | null;
};

export type DomQueryAll = {
  <E extends HTMLElement = HTMLElement>(s: string, r?: ParentNode | Document | null): E[];
};

/** THREE namespace shape when dynamically imported. */
export type ThreeModule = typeof import('three');
