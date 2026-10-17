/* Bardejov — dusk-walk translations */
import langs from '../locales/langs.json';
import sk from '../locales/sk.json';
import type { LangId, LangSpec, LocalePack } from './types';

export const LANGS = langs as LangSpec[];
export const I18N: Record<string, LocalePack> = { sk: sk as LocalePack };

const LOADERS: Partial<Record<LangId, () => Promise<{ default: LocalePack }>>> = {
  cs: () => import('../locales/cs.json') as Promise<{ default: LocalePack }>,
  en: () => import('../locales/en.json') as Promise<{ default: LocalePack }>,
  pl: () => import('../locales/pl.json') as Promise<{ default: LocalePack }>,
  hu: () => import('../locales/hu.json') as Promise<{ default: LocalePack }>,
  uk: () => import('../locales/uk.json') as Promise<{ default: LocalePack }>,
};

export async function loadLocale(id: string): Promise<LocalePack> {
  if (I18N[id]) return I18N[id];
  const load = LOADERS[id as LangId];
  if (!load) return I18N.sk;
  I18N[id] = (await load()).default;
  return I18N[id];
}

export function hasLocale(id: string): boolean {
  return id === 'sk' || !!LOADERS[id as LangId];
}
