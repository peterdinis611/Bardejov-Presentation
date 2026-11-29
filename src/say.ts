/* Shared TTS text shaping — pronunciation + pacing for Web Speech and offline MP3. */

import type { LangId } from './types';

const LEX: Record<LangId, (string | RegExp)[][]> = {
  sk: [
    [/\bMHD\b/g, 'emhádé'],
    [/\bTIK\b/g, 'tík'],
    [/\bGPS\b/g, 'gé pé es'],
    [/beth hamidraš/gi, 'bet hamidraš'],
    [/\bmikve\b/gi, 'mikve'],
    [/svätého Egídia/gi, 'svätého E-gí-dia'],
    [/Egídia/g, 'E-gí-dia'],
    [/Egídius/g, 'E-gí-dius'],
    [/polychrómiu/gi, 'poly-chró-miu'],
    [/polychrómii/gi, 'poly-chró-mii'],
    [/\bcca\b/gi, 'približne'],
    [/pod Busovom/g, 'pod Bu-sovom'],
    [/Busovom/g, 'Bu-sovom'],
  ],
  cs: [
    [/\bMHD\b/g, 'emhádé'],
    [/\bTIK\b/g, 'tík'],
    [/\bGPS\b/g, 'gé pé es'],
    [/beth hamidraš/gi, 'bet hamidraš'],
    [/\bmikve\b/gi, 'mikve'],
    [/Egídia/g, 'E-gí-dia'],
    [/Egídius/g, 'E-gí-dius'],
    [/polychromii/gi, 'poly-chromii'],
    [/\bcca\b/gi, 'přibližně'],
    [/Busovem/g, 'Bu-sovem'],
    [/Busov/g, 'Bu-sov'],
  ],
  en: [
    [/Šariš/g, 'Sha-rish'],
    [/Bardejovské Kúpele/g, 'Bar-de-yov Spa'],
    [/Bardejov Spa/g, 'Bar-de-yov Spa'],
    [/Bardejov/g, 'Bar-de-yov'],
    [/\bmikveh\b/gi, 'mik-veh'],
    [/\bbeth hamidrash\b/gi, 'bet ha-midrash'],
    [/Busov/g, 'Boo-sov'],
    [/polychromy/gi, 'poly-chro-my'],
    [/\bGPS\b/g, 'G P S'],
  ],
  pl: [
    [/\bMHD\b/g, 'em ha de'],
    [/\bTIK\b/g, 'tik'],
    [/Egidiusza/g, 'E-gi-diu-sza'],
    [/Egidiusz/g, 'E-gi-diusz'],
    [/Egídia/g, 'E-gi-dia'],
    [/\bmikwe\b/gi, 'mik-we'],
    [/\bmikve\b/gi, 'mik-we'],
    [/beth hamidraš/gi, 'bet ha-midrasz'],
    [/Šariš/g, 'Sza-risz'],
    [/Busov/g, 'Bu-sow'],
    [/Bardejów/g, 'Bar-de-juv'],
    [/Bardejov/g, 'Bar-de-jov'],
  ],
  hu: [
    [/\bMHD\b/g, 'emhádé'],
    [/\bTIK\b/g, 'tík'],
    [/Egidius/g, 'E-gi-di-usz'],
    [/Egídia/g, 'E-gi-di-a'],
    [/\bmikve\b/gi, 'mikve'],
    [/beth hamidraš/gi, 'bet hamidrás'],
    [/Šariš/g, 'Sáris'],
    [/Busov/g, 'Buszov'],
  ],
  uk: [
    [/\bMHD\b/g, 'ем ха де'],
    [/\bTIK\b/g, 'тік'],
    [/Егідія/g, 'Е-гі-ді-я'],
    [/Егідій/g, 'Е-гі-дій'],
    [/Egídia/g, 'Е-гі-ді-я'],
    [/бет гамідраш/gi, 'бет га-мідраш'],
    [/beth hamidraš/gi, 'бет га-мідраш'],
    [/Шаріш/g, 'Ша-ріш'],
    [/Šariš/g, 'Ша-ріш'],
    [/Бусов/g, 'Бу-сов'],
    [/Busov/g, 'Бу-сов'],
    [/Бардіїв/g, 'Бар-ді-їв'],
    [/Bardejov/g, 'Бар-ді-їв'],
  ],
};

/** Tour-guide pace — a touch slower than default synth. */
export function speechRate(lang: LangId) {
  if (lang === 'en') return 0.9;
  if (lang === 'cs') return 0.88;
  if (lang === 'hu') return 0.85;
  if (lang === 'uk') return 0.86;
  return 0.87;
}

export function speechPitch(lang: LangId) {
  if (lang === 'en' || lang === 'cs') return 1;
  return 1.02;
}

export function prepareSpeech(text: string, lang: LangId = 'sk') {
  let line = String(text || '');
  line = line.replace(/UNESCO|ЮНЕСКО/gi, 'Unesco');
  const rules = LEX[lang] || LEX.sk;
  for (const [re, to] of rules) {
    line = line.replace(re, typeof to === 'string' ? to : String(to));
  }
  line = line
    .replace(/[·•]/g, ', ')
    .replace(/[—–]/g, ', ')
    .replace(/:\s+/g, ', ')
    .replace(/;\s+/g, '. ')
    .replace(/\s*\(\s*/g, ', ')
    .replace(/\s*\)\s*/g, ', ')
    .replace(/,\s*,+/g, ', ')
    .replace(/\s+/g, ' ')
    .trim();
  return line;
}
