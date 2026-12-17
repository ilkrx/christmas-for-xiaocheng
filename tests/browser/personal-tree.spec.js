import { test, expect, devices } from '@playwright/test';
import fs from 'node:fs/promises';
import { auditRendering } from './render-audit.js';

const letter = [
  '冬天总是很适合慢慢期待，不用许多么宏大的愿望，',
  '愿你往后的日子少一点疲惫，多一点惊喜，',
  '一直被善意和温柔包围。',
];

async function openTree(page, suffix = '') {
  const errors = [];
  const requests = [];
  const failures = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('request', request => requests.push(request.url()));
  page.on('response', response => { if (response.status() >= 400) failures.push(`${response.status()} ${response.url()}`); });
  await page.addInitScript(() => {
    window.__music = [];
    window.__audioProbe = null;
    window.__cameraCalls = 0;
    const NativeAudio = window.Audio;
    window.Audio = new Proxy(NativeAudio, {
      construct(target, argumentsList) {
        const audio = Reflect.construct(target, argumentsList);
        window.__music.push(audio);
        return audio;
      },
    });
    document.addEventListener('click', () => {
      if (window.__audioProbe || !window.__music[0]?.src) return;
      const context = new AudioContext();
      const source = context.createMediaElementSource(window.__music[0]);
      const analyser = context.createAnalyser();
      source.connect(analyser);
      analyser.connect(context.destination);
      window.__audioProbe = { context, analyser };
      context.resume();
    }, { capture: true });
    if (navigator.mediaDevices) navigator.mediaDevices.getUserMedia = async () => {
      window.__cameraCalls += 1;
      throw new Error('Camera access must not be requested');
    };
    localStorage.setItem('galaxy_tree_blessing', JSON.stringify({ to: '错误称呼', lines: ['错误祝福'] }));
    localStorage.setItem('galaxy_tree_greeting', '错误标题');
  });
  const baseURL = test.info().project.use.baseURL;
  // The audio preload can keep the window load event pending on a slow CDN;
  // verify the actual scene and asset results after the document is ready.
  await page.goto(new URL(`./${suffix}`, baseURL).href, { waitUntil: 'domcontentloaded' });
  const open = page.getByRole('button', { name: '开启星河', exact: true });
  await expect(open).toBeEnabled({ timeout: 90000 });
  await expect(page.locator('#gift-progress')).toHaveText('16 / 16');
  await open.click();
  await expect(page.locator('body')).not.toHaveClass(/intro-pending/, { timeout: 25000 });
  await expect(page.locator('#webgl-error')).toBeHidden();
  return {
    errors, requests, failures,
    async verify() {
      expect(errors).toEqual([]);
      expect(failures).toEqual([]);
      expect(requests.some(url => /mediapipe|hand_landmarker|supabase/i.test(url))).toBe(false);
      expect(await page.evaluate(() => window.__cameraCalls)).toBe(0);
      const origin = new URL(page.url()).origin;
      expect(requests.filter(url => !url.startsWith(origin) && !url.startsWith(`blob:${origin}`))).toEqual([]);
      const photos = new Set(requests.filter(url => /\/photos\/photo-\d\d.webp$/.test(url)));
      expect(photos.size).toBe(16);
    },
  };
}

async function checkLetter(page, image) {
  await expect(page.locator('#poetry-to')).toHaveText('TO: 小程同学', { timeout: 25000 });
  await expect(page.locator('#poetry-lines')).toHaveText(letter.join(''), { timeout: 20000 });
  await expect(page.locator('#intro-poetry')).toHaveAttribute('aria-hidden', 'false');
  const text = await page.locator('body').innerText();
  expect(text).not.toMatch(/手势|音乐|切歌|编辑|上传|作者|Vvxxx|Galaxy Christmas Tree|拖拽|滚轮|Space|错误/);
  await expect(page.locator('#hint, .brand-mark, #btn-cam, #btn-sound, #btn-blessing, #photo-input, [contenteditable]')).toHaveCount(0);
  const box = await page.locator('.poetry-letter').boundingBox();
  const viewport = page.viewportSize();
  expect(box.x).toBeGreaterThanOrEqual(-1);
  expect(box.y).toBeGreaterThanOrEqual(-1);
  expect(box.x + box.width).toBeLessThanOrEqual(viewport.width + 1);
  expect(box.y + box.height).toBeLessThanOrEqual(viewport.height + 1);
  await fs.mkdir('artifacts', { recursive: true });
  await page.screenshot({ path: `artifacts/${image}.png` });
}

test('desktop keeps the fixed dedication and all 16 photos, plays the requested track on a loop and completes the fireworks', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await auditRendering(page);
  const inspection = await openTree(page, '?s=old-link');
  await checkLetter(page, 'desktop-letter');
  await page.locator('#btn-toolbar-show').click();
  await expect(page.locator('#tree-controls')).toBeVisible();
  expect(await page.locator('#tree-controls').innerText()).not.toMatch(/手势|祝福|音乐|切歌|照片|配色/);
  await expect.poll(() => page.evaluate(() => {
    const audio = window.__music[0];
    return audio && !audio.paused && audio.currentTime > 0;
  })).toBe(true);
  await expect.poll(() => page.evaluate(() => {
    const probe = window.__audioProbe;
    if (!probe) return 0;
    const signal = new Float32Array(probe.analyser.fftSize);
    probe.analyser.getFloatTimeDomainData(signal);
    return Math.sqrt(signal.reduce((sum, sample) => sum + sample * sample, 0) / signal.length);
  })).toBeGreaterThan(0.001);
  const audio = await page.evaluate(() => {
    const music = window.__music[0];
    music.currentTime = music.duration - 0.2;
    return { loop: music.loop, src: music.src, duration: music.duration };
  });
  expect(audio.loop).toBe(true);
  expect(audio.src).toMatch(/^blob:/);
  expect(inspection.requests.some(url => /\/audio\/christmas-loop.mp3$/.test(url))).toBe(true);
  expect(audio.duration).toBeGreaterThan(18);
  expect(audio.duration).toBeLessThan(20);
  await expect.poll(() => page.evaluate(() => window.__music[0].currentTime)).toBeLessThan(5);
  await page.locator('#btn-mode').click();
  await expect(page.locator('#btn-mode')).toHaveText('聚合成树');
  await page.waitForTimeout(1500);
  await expect.poll(() => page.evaluate(() => new Set(window.__renderAudit.galleryTextures).size)).toBe(16);
  await page.screenshot({ path: 'artifacts/desktop-gallery.png' });
  await page.locator('#btn-photo-fireworks').click();
  await expect(page.locator('#btn-photo-fireworks')).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(() => page.evaluate(() => window.__renderAudit.fireworkDraws.some(draw =>
    draw.kind === 'sparks' && draw.age > 0.7 && draw.age < 1.3
  )), { timeout: 20000 }).toBe(true);
  await page.screenshot({ path: 'artifacts/desktop-firework-burst.png' });
  await page.waitForTimeout(2000);
  await page.screenshot({ path: 'artifacts/desktop-fireworks.png' });
  await expect(page.locator('#btn-photo-fireworks')).toHaveAttribute('aria-pressed', 'false', { timeout: 65000 });
  await expect(page.locator('#btn-mode')).toHaveText('聚合成树');
  const render = await page.evaluate(() => window.__renderAudit);
  expect(new Set(render.samples).size).toBe(16);
  expect(new Set(render.photoDetailsDrawn).size).toBe(16);
  expect(render.fireworkDraws.some(draw => draw.kind === 'sparks' && draw.age < 0.64 && draw.count > 1000)).toBe(true);
  expect(render.fireworkDraws.some(draw => draw.kind === 'sparks' && draw.age > 0.64 && draw.age < 1.5)).toBe(true);
  expect(render.fireworkDraws.some(draw => draw.kind === 'photo' && draw.age > 1.72 && draw.count > 10000)).toBe(true);
  await fs.writeFile('artifacts/desktop-render-audit.json', JSON.stringify({
    decodedImages: new Set(render.decoded.map(image => image.src)).size,
    galleryTextures: new Set(render.galleryTextures).size,
    fireworkPhotoSamples: new Set(render.samples).size,
    fireworkPhotoDetailsDrawn: new Set(render.photoDetailsDrawn).size,
    fireworkDraws: render.fireworkDraws.length,
    launchDraws: render.fireworkDraws.filter(draw => draw.kind === 'sparks' && draw.age < 0.64).length,
    burstDraws: render.fireworkDraws.filter(draw => draw.kind === 'sparks' && draw.age >= 0.64).length,
  }, null, 2));
  await inspection.verify();
});

test('phone portrait and landscape fit the screen with no editing or camera UI', async ({ browser }) => {
  const context = await browser.newContext({ ...devices['iPhone 13'], defaultBrowserType: undefined });
  const page = await context.newPage();
  // Exercise the CSS rotation used by iPhone browsers without fullscreen support.
  await page.addInitScript(() => {
    Object.defineProperty(document, 'fullscreenEnabled', { get: () => false });
    Object.defineProperty(document, 'webkitFullscreenEnabled', { get: () => false });
  });
  const inspection = await openTree(page);
  await expect.poll(() => page.evaluate(() => !window.__music[0].paused && window.__music[0].currentTime > 0)).toBe(true);
  await checkLetter(page, 'phone-letter');
  await page.locator('#scene').tap({ position: { x: 30, y: 650 } });
  await page.locator('#btn-toolbar-show').click();
  await expect(page.locator('#btn-full')).toBeHidden();
  await page.locator('#btn-toolbar-landscape').click();
  await expect(page.locator('body')).toHaveClass(/landscape-rotated/);
  const bounds = await page.locator('#scene').boundingBox();
  expect(Math.abs(bounds.width - page.viewportSize().width)).toBeLessThan(2);
  expect(Math.abs(bounds.height - page.viewportSize().height)).toBeLessThan(2);
  const heading = await page.locator('#greeting').boundingBox();
  const recipient = await page.locator('#poetry-to').boundingBox();
  // After CSS rotation the left/right layout maps to the screen's y axis.
  expect(heading.y + heading.height).toBeLessThan(recipient.y);
  const rotatedLetter = await page.locator('.poetry-letter').boundingBox();
  expect(rotatedLetter.x).toBeGreaterThanOrEqual(0);
  expect(rotatedLetter.y).toBeGreaterThanOrEqual(0);
  expect(rotatedLetter.x + rotatedLetter.width).toBeLessThanOrEqual(page.viewportSize().width + 1);
  expect(rotatedLetter.y + rotatedLetter.height).toBeLessThanOrEqual(page.viewportSize().height + 1);
  await page.screenshot({ path: 'artifacts/phone-landscape.png' });
  await inspection.verify();
  await context.close();
});

test('small phone layout and reduced motion keep the letter readable', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 360, height: 640 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });
  const page = await context.newPage();
  const inspection = await openTree(page);
  await checkLetter(page, 'small-phone-letter');
  // Let the opening progress naturally, proving that the letter, particle
  // message and automatic photo show are connected without a button click.
  await expect(page.locator('#btn-photo-fireworks')).toHaveAttribute('aria-pressed', 'true', { timeout: 25000 });
  await expect(page.locator('#btn-photo-fireworks')).toHaveAttribute('aria-pressed', 'false', { timeout: 65000 });
  await expect(page.locator('#btn-mode')).toHaveText('聚合成树');
  await inspection.verify();
  await context.close();
});
