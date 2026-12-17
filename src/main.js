import './letter-fonts.css';
import '@fontsource/great-vibes/latin-400.css';
import './style.css';
import './personal.css';
import { Experience } from './scene/Experience.js';
import { PersonalControls } from './ui/PersonalControls.js';
import { setupMobileLandscape } from './ui/MobileLandscape.js';
import { FixedMusic } from './audio/FixedMusic.js';
import { DEDICATION } from './config/dedication.js';

function showError(message) {
  document.getElementById('webgl-error-text').textContent = message;
  document.getElementById('webgl-error').classList.remove('hidden');
}

function start() {
  const music = new FixedMusic(DEDICATION.music);
  let controls;
  let landscape;
  const syncPlayback = () => landscape?.setPlaying(
    !experience.introCompleted || Boolean(controls?.openingPlaying) || experience.photoFireworks.playing
  );
  const experience = new Experience(document.getElementById('scene'), {
    onError: showError,
    onFirstFrame: () => music.markReady(),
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
  for (const photo of DEDICATION.photos) {
    experience.photoWall.addPhoto({ id: photo.id, dataUrl: photo.url });
  }
}

try {
  start();
} catch (error) {
  console.error(error);
  showError('请使用最新版 Chrome、Edge 或 Safari，并开启硬件加速后刷新页面。');
}
