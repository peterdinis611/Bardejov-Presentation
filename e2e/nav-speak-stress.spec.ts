import { expect, test } from '@playwright/test';
import {
  CHAPTERS,
  fireSpeak,
  GATE_COPY,
  LANGS,
  lastSpoken,
  mockSpeech,
  openSite,
  playingId,
  spoken,
  ttsStats,
  watchPageErrors,
} from './helpers.js';

test.describe('chapter speech stress', () => {
  test.describe.configure({ timeout: 15_000 });

  test('rapid cycle through every chapter keeps a single playing button', async ({ page }) => {
    await mockSpeech(page);
    const errors = watchPageErrors(page);
    await openSite(page);

    const rounds = 24;
    await page.evaluate(
      ({ ids, rounds: n }) => {
        for (let i = 0; i < n; i++) {
          const id = ids[i % ids.length];
          (document.querySelector(`.nav-speak[data-speak="${id}"]`) as HTMLElement | null)?.click();
        }
      },
      { ids: CHAPTERS, rounds }
    );

    const lastId = CHAPTERS[(rounds - 1) % CHAPTERS.length];
    await expect.poll(async () => playingId(page)).toBe(lastId);
    await expect(page.locator('.nav-speak.is-on')).toHaveCount(1);
    expect((await spoken(page)).length).toBeGreaterThanOrEqual(1);
    expect(errors).toEqual([]);
  });

  test('fifty toggles of one chapter end in a stable on/off state', async ({ page }) => {
    await mockSpeech(page);
    const errors = watchPageErrors(page);
    await openSite(page);

    const clicks = 50;
    await page.evaluate((n) => {
      const btn = document.querySelector('.nav-speak[data-speak="gate"]') as HTMLElement | null;
      if (!btn) throw new Error('missing gate speak button');
      for (let i = 0; i < n; i++) btn.click();
    }, clicks);

    await expect.poll(async () => playingId(page)).toBeNull();
    await expect(page.locator('.nav-speak[data-speak="gate"]')).toHaveAttribute(
      'aria-pressed',
      'false'
    );
    expect(errors).toEqual([]);
  });

  test('double-click does not leave two chapters playing', async ({ page }) => {
    await mockSpeech(page);
    await openSite(page);
    await page.locator('.nav-speak[data-speak="suburb"]').dblclick();
    await expect(page.locator('.nav-speak.is-on')).toHaveCount(0);
  });

  test('language hammer while a chapter is playing stays on that chapter', async ({ page }) => {
    await mockSpeech(page);
    const errors = watchPageErrors(page);
    await openSite(page);
    await fireSpeak(page, 'gate');

    const rounds = 8;
    await page.evaluate(
      ({ langs, rounds: n }) => {
        for (let i = 0; i < n; i++) {
          for (const lang of langs) {
            (
              document.querySelector(`#lingua-list [data-lang="${lang}"]`) as HTMLElement | null
            )?.click();
          }
        }
      },
      { langs: LANGS, rounds }
    );

    await expect.poll(async () => playingId(page)).toBe('gate');
    await expect(page.locator('.nav-speak.is-on')).toHaveCount(1);
    await expect.poll(async () => (await lastSpoken(page))?.text || '').toMatch(GATE_COPY.uk);
    const line = await lastSpoken(page);
    expect(line!.lang.toLowerCase().startsWith('uk')).toBeTruthy();
    expect(errors).toEqual([]);
  });

  test('simultaneous clicks leave only the last chapter on', async ({ page }) => {
    await mockSpeech(page);
    await openSite(page);
    await page.evaluate((ids) => {
      ids.forEach((id) => {
        (document.querySelector(`.nav-speak[data-speak="${id}"]`) as HTMLElement | null)?.click();
      });
    }, CHAPTERS);
    await expect.poll(async () => playingId(page)).toBe(CHAPTERS[CHAPTERS.length - 1]);
    await expect(page.locator('.nav-speak.is-on')).toHaveCount(1);
    expect((await lastSpoken(page))!.text.length).toBeGreaterThan(220);
  });

  test('viewport thrash while switching chapters does not throw', async ({ page }) => {
    await mockSpeech(page);
    const errors = watchPageErrors(page);
    await openSite(page);

    const sizes = [
      { width: 390, height: 844 },
      { width: 1280, height: 720 },
      { width: 768, height: 1024 },
      { width: 1440, height: 900 },
    ];
    for (let i = 0; i < sizes.length; i++) {
      await page.setViewportSize(sizes[i]);
      await fireSpeak(page, CHAPTERS[i % CHAPTERS.length]);
    }

    await expect(page.locator('.nav-speak.is-on')).toHaveCount(1);
    expect((await spoken(page)).length).toBeGreaterThanOrEqual(1);
    expect(errors).toEqual([]);
  });

  test('mobile menu open/close hammer still plays', async ({ page }) => {
    await mockSpeech(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await openSite(page);
    await page.evaluate((ids) => {
      const burger = document.querySelector('.nav-burger') as HTMLElement | null;
      const nav = document.getElementById('nav');
      if (!burger || !nav) throw new Error('missing mobile nav chrome');
      for (let i = 0; i < ids.length * 2; i++) {
        burger.click();
        if (!nav.classList.contains('menu-open')) throw new Error('menu did not open');
        (
          document.querySelector(
            `.nav-speak[data-speak="${ids[i % ids.length]}"]`
          ) as HTMLElement | null
        )?.click();
        if (nav.classList.contains('menu-open')) throw new Error('menu stayed open');
      }
    }, CHAPTERS);

    await expect.poll(async () => playingId(page)).toBe(CHAPTERS[CHAPTERS.length - 1]);
    expect((await spoken(page)).length).toBeGreaterThanOrEqual(1);
  });

  test('Chrome keep-alive pokes pause/resume on a long chapter', async ({ page }) => {
    await mockSpeech(page);
    await openSite(page);
    await fireSpeak(page, 'gate');
    expect(await playingId(page)).toBe('gate');
    await expect
      .poll(async () => (await ttsStats(page)).pause, { timeout: 800 })
      .toBeGreaterThanOrEqual(1);
    const stats = await ttsStats(page);
    expect(stats.resume).toBeGreaterThanOrEqual(1);
    expect(await playingId(page)).toBe('gate');
  });
});
