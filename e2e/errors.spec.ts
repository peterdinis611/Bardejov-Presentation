import { expect, test } from '@playwright/test';

test('unknown path serves the 404 gate', async ({ page }) => {
  const res = await page.goto('/neexistujuca-brana');
  expect(res?.status()).toBe(404);
  await expect(page.locator('html')).toHaveClass(/err-404/);
  await expect(page.locator('.err-cta')).toBeVisible();
  await expect(page.locator('.nav-speak, #snd')).toHaveCount(0);
});

test('500 path serves the 500 gate', async ({ page }) => {
  const res = await page.goto('/500');
  expect(res?.status()).toBe(500);
  await expect(page.locator('html')).toHaveClass(/err-500/);
  await expect(page.locator('#err-retry')).toBeVisible();
});

test('direct error documents still load with error status', async ({ page }) => {
  const res404 = await page.goto('/404.html');
  expect(res404?.status()).toBe(404);
  await expect(page.locator('html')).toHaveClass(/err-404/);
  await expect(page.locator('.err-stage')).toBeVisible();

  const res500 = await page.goto('/500.html');
  expect(res500?.status()).toBe(500);
  await expect(page.locator('html')).toHaveClass(/err-500/);
  await expect(page.locator('.err-stage')).toBeVisible();
});
