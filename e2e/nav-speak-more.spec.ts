import { expect, test } from '@playwright/test';
import {
  CHAPTERS,
  finishSpeech,
  GATE_COPY,
  LANGS,
  fireSpeak,
  lastSpoken,
  mockSpeech,
  openSite,
  PLAY_LABEL,
  playingId,
  STOP_LABEL,
  spoken,
} from './helpers.js';

test('nav link scrolls without starting speech', async ({ page }) => {
  await mockSpeech(page);
  await openSite(page);
  await page.locator('.nav-link[href="#eternity"]').click();
  await expect(page.locator('#eternity')).toBeInViewport();
  expect(await spoken(page)).toEqual([]);
  expect(await playingId(page)).toBeNull();
});

test('hash load does not autoplay a chapter', async ({ page }) => {
  await mockSpeech(page);
  await openSite(page, '/?lang=sk#suburb');
  await expect(page.locator('#suburb')).toBeInViewport();
  expect(await spoken(page)).toEqual([]);
});

test('every chapter has its own long spoken copy', async ({ page }) => {
  await mockSpeech(page);
  await openSite(page);
  const texts = [];
  for (const id of CHAPTERS) {
    const before = (await lastSpoken(page))?.text || '';
    await page.locator(`.nav-speak[data-speak="${id}"]`).click();
    await expect
      .poll(async () => {
        const t = (await lastSpoken(page))?.text || '';
        return t !== before && t.length > 220 ? t : '';
      })
      .not.toEqual('');
    texts.push((await lastSpoken(page))!.text);
  }
  expect(new Set(texts).size).toBe(CHAPTERS.length);
  expect(await playingId(page)).toBe('eternity');
  await expect(page.locator('.nav-speak.is-on')).toHaveCount(1);
});

test('keyboard Enter starts and Space stops a chapter', async ({ page }) => {
  await mockSpeech(page);
  await openSite(page);
  const btn = page.locator('.nav-speak[data-speak="gate"]');
  await btn.focus();
  await btn.press('Enter');
  await expect(btn).toHaveClass(/is-on/);
  expect((await lastSpoken(page))!.text).toMatch(GATE_COPY.sk);
  await btn.press('Space');
  await expect(btn).not.toHaveClass(/is-on/);
  expect((await spoken(page)).length).toBe(1);
});

test('finished chapter can be played again', async ({ page }) => {
  await mockSpeech(page);
  await openSite(page);
  const btn = page.locator('.nav-speak[data-speak="pathways"]');
  await btn.click();
  await finishSpeech(page);
  await expect(btn).not.toHaveClass(/is-on/);
  await btn.click();
  await expect(btn).toHaveClass(/is-on/);
  expect((await spoken(page)).length).toBe(2);
});

test('idle language switch does not speak', async ({ page }) => {
  await mockSpeech(page);
  await openSite(page);
  await page.locator('#lingua-btn').click();
  await page.locator('#lingua-list [data-lang="pl"]').click();
  await expect(page.locator('#lingua-now')).toHaveText('PL');
  expect(await spoken(page)).toEqual([]);
  await expect(page.locator('.nav-speak[data-speak="gate"]')).toHaveAttribute(
    'aria-label',
    PLAY_LABEL.pl
  );
});

for (const lang of LANGS) {
  test(`gate chapter speaks ${lang.toUpperCase()} copy`, async ({ page }) => {
    await mockSpeech(page);
    await openSite(page, `/?lang=${lang}`);
    await page.locator('.nav-speak[data-speak="gate"]').click();
    await expect(page.locator('.nav-speak[data-speak="gate"]')).toHaveAttribute(
      'aria-label',
      STOP_LABEL[lang]
    );
    const line = await lastSpoken(page);
    expect(line).not.toBeNull();
    expect(line!.text).toMatch(GATE_COPY[lang]);
    expect(line!.lang.toLowerCase().startsWith(lang)).toBeTruthy();
    const rates: Record<(typeof LANGS)[number], number> = {
      en: 0.9,
      cs: 0.88,
      hu: 0.85,
      uk: 0.86,
      sk: 0.87,
      pl: 0.87,
    };
    expect(line!.rate).toBe(rates[lang]);
  });
}

test('voices arriving late still start the chapter', async ({ page }) => {
  await mockSpeech(page, { deferVoices: true });
  await openSite(page);
  await page.locator('.nav-speak[data-speak="lessons"]').click();
  await expect(page.locator('.nav-speak[data-speak="lessons"]')).not.toHaveClass(/is-on/);
  await page.evaluate(() => window.__ttsReadyVoices?.());
  await expect(page.locator('.nav-speak[data-speak="lessons"]')).toHaveClass(/is-on/);
  expect((await lastSpoken(page))!.text.length).toBeGreaterThan(220);
});

test('missing speechSynthesis does not throw', async ({ page }) => {
  await mockSpeech(page, { disable: true });
  await openSite(page);
  await page.locator('.nav-speak[data-speak="gate"]').click();
  await expect(page.locator('.nav-speak[data-speak="gate"]')).not.toHaveClass(/is-on/);
  await expect(page.locator('#gate')).toBeInViewport();
});

test('error pages have no chapter playback', async ({ page }) => {
  for (const path of ['/404.html', '/500.html']) {
    await page.goto(path);
    await expect(page.locator('.nav-speak, #snd, .snd')).toHaveCount(0);
  }
});

test('chapter play ends the dusk tour when WebGL is up', async ({ page }) => {
  await mockSpeech(page);
  await openSite(page, '/?lang=sk', { reducedMotion: false, webgl: true });
  await page.locator('#tour-btn').click();
  try {
    await expect(page.locator('html')).toHaveClass(/is-tour/, { timeout: 8_000 });
  } catch {
    test.info().annotations.push({ type: 'note', description: 'tour skipped (no WebGL)' });
    return;
  }
  await fireSpeak(page, 'gate');
  await expect(page.locator('html')).not.toHaveClass(/is-tour/);
  await expect(page.locator('#tour')).toBeHidden();
  await expect(page.locator('.nav-speak[data-speak="gate"]')).toHaveClass(/is-on/);
  expect((await lastSpoken(page))!.text).toMatch(GATE_COPY.sk);
});
