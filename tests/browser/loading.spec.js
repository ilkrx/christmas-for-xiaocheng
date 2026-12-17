import { test, expect } from '@playwright/test';

test('a failed photo keeps the gift closed until a retry decodes all 16 images', async ({ page }) => {
  let attempts = 0;
  let recovered = false;
  await page.route('**/photos/photo-03.webp', route => {
    attempts += 1;
    return recovered ? route.continue() : route.fulfill({ status: 503, body: 'Temporarily unavailable' });
  });
  await page.goto('./', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('button', { name: '重新加载' })).toBeVisible({ timeout: 45000 });
  await expect(page.getByRole('button', { name: '开启星河', exact: true })).toBeDisabled();
  expect(attempts).toBeGreaterThan(1);
  await expect(page.locator('body')).toHaveClass(/intro-pending/);
  recovered = true;
  await page.getByRole('button', { name: '重新加载' }).click();
  await expect(page.getByRole('button', { name: '开启星河', exact: true })).toBeEnabled({ timeout: 25000 });
  await expect(page.locator('#gift-progress')).toHaveText('16 / 16');
  await page.getByRole('button', { name: '开启星河', exact: true }).click();
  await expect(page.locator('body')).not.toHaveClass(/intro-pending/, { timeout: 25000 });
});

test('opening waits until the soundtrack is downloaded and decodable', async ({ page }) => {
  let allowAudio;
  const audioReady = new Promise(resolve => { allowAudio = resolve; });
  await page.route('**/audio/christmas-loop.mp3', async route => {
    await audioReady;
    const response = await route.fetch();
    await route.fulfill({ response, headers: { ...response.headers(), 'content-type': 'audio/mp3' } });
  });
  await page.goto('./', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('#gift-progress')).toHaveText('16 / 16');
  await expect(page.getByRole('button', { name: '开启星河', exact: true })).toBeDisabled();
  await expect(page.locator('body')).toHaveClass(/intro-pending/);
  allowAudio();
  await expect(page.getByRole('button', { name: '开启星河', exact: true })).toBeEnabled({ timeout: 25000 });
});
