# Bardejov

Súmraková prechádzka UNESCO Bardejovom — jedna dlhá editorial scroll stránka: námestie, hradby, pamäť (letopis / cechy / oltáre), židovské predmestie, itinerár dňa a kúpele.

Nie je to portál s desiatimi routami. Jazykové shelly (`/en`, `/pl`, …), JSON-LD a sitemap áno. PWA podrží dlažbu aj offline.

## Spustenie

```bash
npm install
npm run dev
```

| Príkaz | Čo robí |
|--------|---------|
| `npm run build` | Optimalizácia obrázkov + Vite build do `dist/` |
| `npm run preview` | Lokálny náhľad produkčného buildu |
| `npm run build:pages` | Build pre GitHub Pages (`/Bardejov-Presentation/`) |
| `npm run images` | Len `scripts/opt-images.ts` (AVIF/WebP) |
| `npm run i18n` | Validácia locale kľúčov proti SK |
| `npm run typecheck` | `tsc --noEmit` (strict) |
| `npm run typecheck:e2e` | Playwright e2e types |
| `npm run check` | Biome + TypeScript + i18n |
| `npm test` | Playwright e2e |

### Premenné prostredia

- `VITE_SITE_URL` / `VITE_SITE` — kanonický origin (SEO, sitemap, Open Graph). Bez neho ostávajú relatívne cesty.
- `VITE_BASE` — base path (napr. `/Bardejov-Presentation/` na Pages).

## Jazyky

SK je bundled. CS, EN, PL, HU, UK sa načítajú lazy z `locales/*.json`. Prepínač v hlavičke, URL `?lang=en` alebo shell `/en`.

Po zmene textov:

```bash
npm run i18n
```

## Štruktúra

```
index.html          # jedna súmraková os (#gate … #walk … #eternity)
locales/            # sk, cs, en, pl, hu, uk (+ langs.json)
public/sw.js        # PWA bv-dusk-4: shell/static/media caches, offline 404/500
src/
  main.ts           # boot: scroll, i18n, nav, sheet
  town.ts           # Three.js mesto (lazy import three)
  speech.ts         # TTS kapitol
  walk.ts           # itinerár, počasie, zdieľanie lístka
  here.ts           # GPS zóny
  seo.ts / dusk.ts / then.ts / pwa.ts …
e2e/                # Playwright (TypeScript)
scripts/            # i18n.ts, opt-images.ts, tts.ts
```

### Návštevnícka os

Hero → námestie (parcely + mini-lístok CISTA) → hradby → pamäť (kotvy Letopis / Cechy / Oltáre) → predmestie → itinerár → kúpele.

Menu: Forum, Moenia, Memoria, Suburbium, **Iter**, Aquae. Päť chipov v heroi; hlasové kapitoly ostávajú päť (itinerár nie je spoken chapter).

Zdieľanie dňa: `/?lang=pl&iter=half#walk`.

**Pečať dňa** — pri scrollovaní kapitol zbierate latinské pečate (FORUM → VESPER). Po 4+ pečatiach SVG mapa dňa; po súmraku VESPER.

**Súmrakový strip** — odpočítavanie k západu + „Kam teraz“ podľa hodín / dažďa / svetla.

**ITER checklist** — zastávky s minútami, odškrtnutie a GPS „som tu“.

**Offline balík** — button Pripraviť offline (hero + jazyk + iter MP3).

**Three.js** — tap na radnicu / vežu / baštu otvorí sheet; dážď/hmla podľa Open-Meteo; zimný vs letný súmrak.

**Počuj trasu** — ak existuje `public/audio/{lang}-{section}.mp3`, prehrá sa súbor; inak Web Speech.

```bash
npm run tts -- --engine say --batch --lang sk
npm run tts -- --engine say --batch --langs en,cs
```

## Stack

Vite 6 · TypeScript **strict** · Three.js (idle / gesto) · custom dusk CSS · Biome · Playwright.

Lístok hodín je ručný (TIK); počasie cez Open-Meteo. „Overte pred cestou.“
