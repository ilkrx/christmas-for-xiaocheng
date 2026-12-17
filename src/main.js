import './letter-fonts.css';
import '@fontsource/great-vibes/latin-400.css';
import './style.css';
import './personal.css';
import { Experience } from './scene/Experience.js';
import { PersonalControls } from './ui/PersonalControls.js';
import { setupMobileLandscape } from './ui/MobileLandscape.js';
import { FixedMusic } from './audio/FixedMusic.js';
import { DEDICATION } from './config/dedication.js';
import { loadAllGiftPhotos, loadGiftMusic } from './storage/GiftAssets.js';

function showError(message) {
  document.getElementById('webgl-error-text').textContent = message;
  document.getElementById('webgl-error').classList.remove('hidden');
}

function start() {
  const music = new FixedMusic();
  let controls;
  let landscape;
  const openButton = document.getElementById('btn-gift-open');
  let initialPhotos;
  let preparedMusic;
  const photoSource = new Map();
  const giftRetry = document.getElementById('btn-gift-retry');
  const giftMessage = document.getElementById('gift-message');
  const giftProgress = document.getElementById('gift-progress');
  const giftProgressBar = document.querySelector('.gift-progress-track');
  const giftProgressFill = document.getElementById('gift-progress-fill');
  let opened = false;
  let retrying = false;
  const syncPlayback = () => landscape?.setPlaying(
    !experience.introCompleted || Boolean(controls?.openingPlaying) || experience.photoFireworks.playing
  );
  const experience = new Experience(document.getElementById('scene'), {
    deferStart: true,
    onError: showError,
    onIntroStart: () => {
      document.body.classList.add('intro-pending');
      controls?.cancelIntroPoetry();
      syncPlayback();
    },
    onIntroReveal: () => document.body.classList.remove('intro-pending'),
    onIntroComplete: () => {
      controls?.playIntroPoetry();
      syncPlayback();
    },
    onFocusChange: () => controls?.syncMode(),
    onCanvasTap: () => landscape?.toggleControls(),
    onPhotoFireworksChange: (playing, failed) => {
      controls?.syncFireworks(playing, failed);
      syncPlayback();
    },
  });
  controls = new PersonalControls(experience, syncPlayback);
  landscape = setupMobileLandscape(
    document.getElementById('btn-landscape'),
    document.getElementById('btn-toolbar-landscape'),
    experience.mobile,
    () => controls.setToolbarHidden(true)
  );
  syncPlayback();
  openButton.addEventListener('click', async () => {
    if (!initialPhotos || opened || openButton.disabled) return;
    opened = true;
    openButton.disabled = true;
    giftMessage.textContent = '星河马上为你点亮……';
    document.body.classList.remove('gift-loading', 'gift-error');
    document.body.classList.add('gift-open');
    // Start audio synchronously within the opening click to retain the
    // browser's transient, one-use user activation for audio playback.
    music.markReady();
    initialPhotos.forEach(photo => {
      experience.photoWall.addPhoto({ id: photo.id, dataUrl: photo.url, image: photo.image });
    });
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    experience.start();
    experience.replayIntro();
  });
  document.body.classList.add('gift-loading');

  const loadPhotos = async () => {
    if (retrying) return;
    retrying = true;
    giftRetry.hidden = true;
    openButton.disabled = true;
    document.body.classList.remove('gift-error');
    giftMessage.textContent = '正在准备星河与照片……';
    try {
      const pending = DEDICATION.photos.filter(photo => !photoSource.has(photo.id));
      const result = await loadAllGiftPhotos(pending, {
        concurrency: 3,
        onPhotoLoaded(index, photo) {
          photoSource.set(pending[index].id, photo);
          const count = photoSource.size;
          giftProgress.textContent = `${count} / ${DEDICATION.photos.length}`;
          giftProgressBar.setAttribute('aria-valuenow', String(count));
          giftProgressFill.style.width = `${count / DEDICATION.photos.length * 100}%`;
        },
        onRetry(index, attempt) {
          const id = pending[index]?.id || '';
          const photoIndex = id.match(/\d+$/)?.[0] || String(index + 1);
          giftMessage.textContent = `正在重试第 ${photoIndex} 张照片（${attempt}/3）……`;
        },
      });
      if (result.failures.length) {
        const missing = result.failures
          .map(({ index }) => pending[index]?.id?.match(/\d+$/)?.[0])
          .filter(Boolean);
        const list = missing.map(index => `第 ${index} 张`).join('、');
        giftMessage.textContent = `${list}暂时无法载入。已准备的 ${photoSource.size} 张会保留，连接恢复后点下方按钮重试。`;
        giftRetry.hidden = false;
        document.body.classList.add('gift-error');
        return;
      }

      if (!preparedMusic) {
        giftMessage.textContent = '照片已齐全，正在检查背景音乐……';
        const soundtrack = await loadGiftMusic(DEDICATION.music);
        const audioReady = await music.setUrl(soundtrack.url);
        if (!audioReady) throw new Error('浏览器尚未解码背景音乐');
        preparedMusic = soundtrack;
      }

      initialPhotos = DEDICATION.photos.map(photo => photoSource.get(photo.id)).filter(Boolean);
      giftProgress.textContent = `${initialPhotos.length} / ${DEDICATION.photos.length}`;
      giftProgressBar.setAttribute('aria-valuenow', String(initialPhotos.length));
      giftProgressFill.style.width = '100%';
      giftMessage.textContent = '16 张照片与背景音乐已准备好';
      document.body.classList.add('gift-ready');
      openButton.disabled = false;
    } catch (error) {
      const message = error?.message || '背景音乐或照片暂时无法下载。';
      giftMessage.textContent = `${message} 网络恢复后点下方按钮重试，已载入的照片会保留。`;
      giftRetry.hidden = false;
      document.body.classList.add('gift-error');
      console.warn('Gift assets have not all loaded:', error);
    } finally {
      retrying = false;
    }
  };
  document.getElementById('btn-gift-retry').addEventListener('click', loadPhotos);
  loadPhotos();

  window.addEventListener('pagehide', event => {
    if (event.persisted) return;
    music.dispose();
    for (const photo of photoSource.values()) photo.release();
    preparedMusic?.release();
  });
}

function markFatalError(error) {
  console.error(error);
  const webglMessage = document.getElementById('webgl-error-text');
  if (webglMessage) {
    webglMessage.textContent = error?.message || '请刷新页面后重试。';
    document.getElementById('webgl-error').classList.remove('hidden');
  }
}

try {
  start();
} catch (error) {
  markFatalError(error);
}
