// A fixed local track: retry on interaction when browser autoplay is blocked.
export class FixedMusic {
  constructor(url) {
    this.audio = new Audio(url);
    this.audio.loop = true;
    this.audio.preload = 'auto';
    this.audio.volume = 0.65;
    this.audio.setAttribute('playsinline', '');
    this.ready = false;
    this.pending = false;
    this.play = this.play.bind(this);
    for (const event of ['pointerdown', 'touchend', 'keydown', 'click']) {
      window.addEventListener(event, this.play, { capture: true, passive: true });
    }
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.audio.pause();
      else this.play();
    });
    document.addEventListener('WeixinJSBridgeReady', () => {
      window.WeixinJSBridge?.invoke('getNetworkType', {}, this.play);
    }, { once: true });
    if (window.WeixinJSBridge?.invoke) {
      window.WeixinJSBridge.invoke('getNetworkType', {}, this.play);
    }
  }

  markReady() {
    this.ready = true;
    this.play();
  }

  play() {
    if (!this.ready || document.hidden || this.pending || !this.audio.paused) return;
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch {}
    this.pending = true;
    this.audio.play().catch(() => {
      // Keep listening for the visitor's first click or touch.
    }).finally(() => { this.pending = false; });
  }
}
