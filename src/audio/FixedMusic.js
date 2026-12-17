// Reuse the user's opening gesture to start audio on browsers that reject
// autoplay. Never show music controls in the dedicated gift interface.
export class FixedMusic {
  constructor(url) {
    this.audio = url ? new Audio(url) : new Audio();
    this.audio.loop = true;
    this.audio.preload = 'auto';
    this.audio.volume = 0.7;
    this.audio.setAttribute('playsinline', '');
    this.ready = false;
    this.pending = false;
    this.startedByGesture = false;
    this.disposed = false;
    this.onChange = () => {};
    this.onMediaError = () => this._emitState();
    this.audio.addEventListener('error', this.onMediaError);
    this.audio.addEventListener('playing', () => this._emitState());
    this.audio.addEventListener('pause', () => this._emitState());
    this.audio.addEventListener('ended', () => this.play());
    this.play = this.play.bind(this);
    this._onInteraction = () => {
      this.startedByGesture = true;
      this.play({ fromGesture: true });
    };
    for (const event of ['pointerdown', 'touchend', 'keydown', 'click']) {
      window.addEventListener(event, this._onInteraction, { capture: true, passive: true });
    }
    this._onVisibility = () => {
      if (document.hidden) this.audio.pause();
      else this.play();
    };
    document.addEventListener('visibilitychange', this._onVisibility);
    this._onWeChatReady = () => {
      window.WeixinJSBridge?.invoke('getNetworkType', {}, () => {
        this.startedByGesture = true;
        this.play({ fromGesture: true });
      });
    };
    document.addEventListener('WeixinJSBridgeReady', this._onWeChatReady, { once: true });
    if (window.WeixinJSBridge?.invoke) this._onWeChatReady();
  }

  setOnChange(callback) {
    this.onChange = callback || (() => {});
  }

  _emitState() {
    this.onChange({
      playing: !this.audio.paused && !this.audio.error,
      error: Boolean(this.audio.error || this.error),
    });
  }

  markReady() {
    this.ready = true;
    this.play();
  }

  play({ fromGesture = false } = {}) {
    if (!this.ready || this.disposed || document.hidden || !this.audio.paused) return;
    if (this.pending && !fromGesture) return;
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch {}
    this.pending = true;
    this._emitState();
    let attempt;
    try {
      attempt = this.audio.play();
    } catch (error) {
      this.pending = false;
      this.error = error;
      this._emitState();
      return;
    }
    Promise.resolve(attempt).then(() => {
      this.pending = false;
      this.error = null;
      if (this.disposed) this.audio.pause();
      this._emitState();
    }, error => {
      this.pending = false;
      this.error = error;
      this._emitState();
    });
  }

  setUrl(url) {
    if (this.audio.src === url && this.audio.readyState >= 2) return Promise.resolve(true);
    this.audio.pause();
    this.audio.src = url;
    this.audio.load();
    this.pending = false;
    if (this.ready) this.play();
    if (this.audio.readyState >= 2) return Promise.resolve(true);
    return new Promise((resolve, reject) => {
      let settled = false;
      const cleanup = () => {
        clearTimeout(timeout);
        this.audio.removeEventListener('loadeddata', onReady);
        this.audio.removeEventListener('canplay', onReady);
        this.audio.removeEventListener('error', onError);
      };
      const finish = callback => value => {
        if (settled) return;
        settled = true;
        cleanup();
        callback(value);
      };
      const onReady = finish(() => resolve(true));
      const onError = finish(() => reject(new Error('背景音乐文件无法播放')));
      const timeout = setTimeout(() => finish(() => reject(new Error('背景音乐加载超时')))(), 20000);
      this.audio.addEventListener('loadeddata', onReady, { once: true });
      this.audio.addEventListener('canplay', onReady, { once: true });
      this.audio.addEventListener('error', onError, { once: true });
      if (this.audio.readyState >= 2) onReady();
    });
  }

  dispose() {
    this.disposed = true;
    this.audio.pause();
    this.audio.removeEventListener('error', this.onMediaError);
    for (const event of ['pointerdown', 'touchend', 'keydown', 'click']) {
      window.removeEventListener(event, this._onInteraction, { capture: true });
    }
    document.removeEventListener('visibilitychange', this._onVisibility);
    document.removeEventListener('WeixinJSBridgeReady', this._onWeChatReady);
    this.audio.removeAttribute('src');
    this.audio.load();
  }
}
