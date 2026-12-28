/* Bardejov — dusk-walk translations */
import langs from '../locales/langs.json';
import sk from '../locales/sk.json';
import type { LangId, LangSpec, LocalePack } from './types';

export const LANGS = langs as LangSpec[];
export const I18N: Record<string, LocalePack> = { sk: sk as LocalePack };

const LANG_IDS: readonly LangId[] = ['sk', 'cs', 'en', 'pl', 'hu', 'uk'];

const LOADERS: Partial<Record<LangId, () => Promise<{ default: LocalePack }>>> = {
  cs: () => import('../locales/cs.json') as Promise<{ default: LocalePack }>,
  en: () => import('../locales/en.json') as Promise<{ default: LocalePack }>,
  pl: () => import('../locales/pl.json') as Promise<{ default: LocalePack }>,
  hu: () => import('../locales/hu.json') as Promise<{ default: LocalePack }>,
  uk: () => import('../locales/uk.json') as Promise<{ default: LocalePack }>,
};

export function hasLocale(id: string): id is LangId {
  return (LANG_IDS as readonly string[]).includes(id);
}

export async function loadLocale(id: string): Promise<LocalePack> {
  if (!hasLocale(id)) return I18N.sk as LocalePack;
  if (Object.hasOwn(I18N, id)) {
    const cached = I18N[id];
    if (cached) return cached;
  }
  if (id === 'sk') return I18N.sk as LocalePack;
  const load = LOADERS[id];
  if (typeof load !== 'function') return I18N.sk as LocalePack;
  const pack = (await load()).default;
  I18N[id] = pack;
  return pack;
}
