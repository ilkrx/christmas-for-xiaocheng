import { DEDICATION } from '../config/dedication.js';
import { THEMES } from '../config/themes.js';
import { BlessingFinale } from './BlessingFinale.js';
import { getFullscreenElement, isFullscreenSupported, enterFullscreen, exitFullscreen } from './MobileLandscape.js';

export class PersonalControls {
  constructor(experience, onPlaybackChange) {
    this.experience = experience;
    this.onPlaybackChange = onPlaybackChange;
    this.openingPlaying = false;
    this.timers = [];
    this.run = 0;
    this.poetry = document.getElementById('intro-poetry');
    this.greeting = document.getElementById('greeting');
    this.toolbar = document.getElementById('tree-controls');
    this.restore = document.getElementById('btn-toolbar-show');
    this.rotate = document.getElementById('btn-rotate');
    this.mode = document.getElementById('btn-mode');
    this.fireworks = document.getElementById('btn-photo-fireworks');
    this.fullscreen = document.getElementById('btn-full');
    this.finale = new BlessingFinale(document.getElementById('blessing-finale'), () => experience.targetTheme);
    experience.setTheme(DEDICATION.themeId);
    const theme = THEMES[DEDICATION.themeId];
    for (const [name, value] of Object.entries({ accent: theme.accent, 'accent-soft': theme.accentSoft, 'greeting-color': theme.textColor, 'greeting-shadow': theme.textShadow })) {
      document.documentElement.style.setProperty(`--${name}`, value);
    }
    this.greeting.textContent = DEDICATION.greeting;
    this.fontReady = Promise.all([
      document.fonts.load('400 24px "Long Cang"', DEDICATION.blessing.to + DEDICATION.blessing.lines.join('')),
      document.fonts.load('400 40px "Great Vibes"', DEDICATION.greeting),
    ]).catch(() => []);
    this.bindEvents();
    this.setToolbarHidden(true);
  }

  setToolbarHidden(hidden) {
    const moveFocus = hidden && this.toolbar.contains(document.activeElement);
    this.toolbar.hidden = hidden;
    this.toolbar.inert = hidden;
    this.restore.hidden = !hidden;
    this.restore.setAttribute('aria-expanded', String(!hidden));
    if (moveFocus) this.restore.focus({ preventScroll: true });
    if (!hidden) this.rotate.focus({ preventScroll: true });
  }

  syncMode() {
    const hidden = this.experience.mode !== 'TREE' || this.experience.photoFireworks.hasPhotos;
    this.greeting.classList.toggle('greeting-hidden', hidden);
    this.mode.textContent = this.experience.mode === 'TREE' ? '星云散开' : '聚合成树';
    this.mode.setAttribute('aria-pressed', String(this.experience.mode !== 'TREE'));
    if (hidden && this.openingPlaying) this.cancelIntroPoetry();
  }

  syncFireworks(playing, failed) {
    this.fireworks.textContent = playing ? '停止烟花' : '烟花秀';
    this.fireworks.setAttribute('aria-pressed', String(playing));
    this.syncMode();
    if (failed) console.warn('A fixed photo could not be loaded.');
  }

  cancelIntroPoetry() {
    this.run += 1;
    this.timers.forEach(clearTimeout);
    this.timers = [];
    this.finale.cancel();
    this.poetry.classList.add('hidden');
    this.poetry.classList.remove('is-visible', 'is-fading');
    this.poetry.setAttribute('aria-hidden', 'true');
    this.openingPlaying = false;
    this.onPlaybackChange();
  }

  async playIntroPoetry() {
    this.cancelIntroPoetry();
    this.openingPlaying = true;
    this.onPlaybackChange();
    const run = this.run;
    await this.fontReady;
    if (run !== this.run || this.experience.mode !== 'TREE') return;
    const schedule = (callback, delay) => this.timers.push(setTimeout(() => {
      if (run === this.run) callback();
    }, delay));
    const recipient = document.getElementById('poetry-to');
    const body = document.getElementById('poetry-lines');
    recipient.textContent = '';
    body.replaceChildren();
    this.poetry.classList.remove('hidden', 'is-fading');
    this.poetry.classList.add('poetry-font-ready');
    this.poetry.setAttribute('aria-hidden', 'false');
    requestAnimationFrame(() => { if (run === this.run) this.poetry.classList.add('is-visible'); });
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let delay = 80;
    const type = (element, text) => {
      const characters = Array.from(text);
      if (reduced) { element.textContent = text; return; }
      characters.forEach((_, index) => {
        schedule(() => { element.textContent = characters.slice(0, index + 1).join(''); }, delay);
        delay += 65;
      });
      delay += 160;
    };
    type(recipient, DEDICATION.blessing.to);
    for (const text of DEDICATION.blessing.lines) {
      const line = document.createElement('div');
      line.className = 'poetry-line';
      body.append(line);
      type(line, text);
    }
    schedule(() => {
      this.poetry.classList.add('is-fading');
      this.poetry.classList.remove('is-visible');
      schedule(() => {
        this.poetry.classList.add('hidden');
        this.poetry.setAttribute('aria-hidden', 'true');
        this.finale.play(DEDICATION.blessing, () => {
          this.openingPlaying = false;
          if (this.experience.mode === 'TREE') this.experience.startPhotoFireworks();
          this.onPlaybackChange();
        });
      }, 3000);
    }, delay + 6500);
  }

  toggleMode() {
    this.cancelIntroPoetry();
    this.experience.setMode(this.experience.mode === 'TREE' ? 'SCATTER' : 'TREE');
    this.syncMode();
  }

  startFireworks() {
    this.cancelIntroPoetry();
    if (this.experience.photoFireworks.playing) this.experience.photoFireworks.stop();
    else this.experience.startPhotoFireworks();
    this.setToolbarHidden(true);
  }

  bindEvents() {
    this.restore.addEventListener('click', () => this.setToolbarHidden(false));
    document.getElementById('btn-toolbar-hide').addEventListener('click', () => this.setToolbarHidden(true));
    this.rotate.addEventListener('click', () => {
      this.experience.setAutoRotate(!this.experience.autoRotate);
      this.rotate.textContent = this.experience.autoRotate ? '暂停旋转' : '继续旋转';
      this.rotate.setAttribute('aria-label', this.rotate.textContent);
    });
    document.getElementById('btn-replay').addEventListener('click', () => {
      this.experience.replayIntro();
      this.syncMode();
      this.setToolbarHidden(true);
    });
    this.mode.addEventListener('click', () => this.toggleMode());
    this.fireworks.addEventListener('click', () => this.startFireworks());
    document.getElementById('select-quality').addEventListener('change', (event) => this.experience.setQuality(event.target.value));
    this.fullscreen.hidden = !isFullscreenSupported();
    this.fullscreen.addEventListener('click', () => getFullscreenElement() ? exitFullscreen() : enterFullscreen());
    for (const event of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(event, () => {
      this.fullscreen.textContent = getFullscreenElement() ? '退出全屏' : '全屏';
    });
    document.addEventListener('keydown', (event) => {
      if (['BUTTON', 'SELECT', 'INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName)) {
        if (event.key === 'Escape') this.setToolbarHidden(true);
        return;
      }
      if (event.key === 'Escape') {
        this.cancelIntroPoetry();
        if (this.experience.photoFireworks.playing) this.experience.photoFireworks.stop();
        if (this.experience.mode === 'FOCUS') this.experience.exitFocus();
        this.setToolbarHidden(true);
        this.syncMode();
      } else if (event.code === 'Space') {
        event.preventDefault();
        this.rotate.click();
      } else if (event.key.toLowerCase() === 'x') this.toggleMode();
    });
  }
}
