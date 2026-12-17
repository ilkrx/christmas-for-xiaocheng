import assert from 'node:assert/strict';
import test from 'node:test';
import { FixedMusic } from '../src/audio/FixedMusic.js';

test('a pending media request does not prevent a fresh user interaction from starting playback', async () => {
  const previousDocument = globalThis.document;
  const previousWindow = globalThis.window;
  const previousNavigator = globalThis.navigator;
  globalThis.document = { hidden: false };
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: {} });
  globalThis.window = {};
  try {
    let attempts = 0;
    const music = Object.assign(Object.create(FixedMusic.prototype), {
      ready: true,
      pending: false,
      onChange() {},
      audio: { paused: true, play() { attempts += 1; return new Promise(() => {}); } },
    });
    music.play();
    music.play();
    music.play({ fromGesture: true });
    assert.equal(attempts, 2);
  } finally {
    globalThis.document = previousDocument;
    if (previousNavigator === undefined) delete globalThis.navigator;
    else Object.defineProperty(globalThis, 'navigator', { configurable: true, value: previousNavigator });
    globalThis.window = previousWindow;
  }
});
