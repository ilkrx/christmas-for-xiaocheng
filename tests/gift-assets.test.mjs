import assert from 'node:assert/strict';
import test from 'node:test';
import { loadAllGiftPhotos, loadGiftMusic, loadGiftPhoto } from '../src/storage/GiftAssets.js';

function photoMocks(failFirst = 0) {
  const attempts = new Map();
  const released = [];
  const options = {
    retries: 3,
    timeoutMs: 100,
    pause: async () => {},
    createObjectURL: () => 'blob:photo',
    revokeObjectURL: url => released.push(url),
    createImage: () => ({
      naturalWidth: 24,
      naturalHeight: 32,
      async decode() {
        if (this.failDecode) throw new Error('corrupt image');
      },
    }),
    async fetchFn(url) {
      const count = (attempts.get(url) || 0) + 1;
      attempts.set(url, count);
      if (count <= failFirst) return new Response('busy', { status: 503 });
      return new Response(new Blob([url], { type: 'image/webp' }), {
        headers: { 'content-type': 'image/webp' },
      });
    },
  };
  return { options, attempts, released };
}

test('a failed photo is retried before its decoded image is accepted', async () => {
  const { options, attempts } = photoMocks(2);
  const loaded = await loadGiftPhoto({ id: '01', url: '/photos/photo-01.webp' }, options);
  assert.equal(attempts.get('/photos/photo-01.webp'), 3);
  assert.equal(loaded.image.naturalWidth, 24);
  assert.equal(loaded.url, 'blob:photo');
  loaded.release();
});

test('partial photo failures are reported and successful photos remain available for retry', async () => {
  const photos = Array.from({ length: 16 }, (_, i) => ({ id: String(i + 1), url: `/photos/photo-${i + 1}.webp` }));
  const failedPhoto = '/photos/photo-9.webp';
  const mocks = photoMocks();
  const originalFetch = mocks.options.fetchFn;
  mocks.options.fetchFn = async url => url === failedPhoto
    ? new Response('missing', { status: 404 })
    : originalFetch(url);
  const partial = await loadAllGiftPhotos(photos, mocks.options);
  assert.equal(partial.failures[0].index, 8);
  assert.equal(partial.total, 16);
  assert.equal(partial.loadedPhotos.length, 15);
  assert.equal(mocks.released.length, 0);
  assert.equal(partial.loadedPhotos[0].id, photos[0].id);
  const repeated = await loadGiftPhoto(photos[0], mocks.options);
  assert.equal(repeated, partial.loadedPhotos[0]);
  assert.equal(mocks.attempts.get(photos[0].url), 1);
  assert.ok([...mocks.attempts.values()].every(count => count <= 3));
});

test('every requested photo eventually loads using bounded parallel downloads', async () => {
  const photos = Array.from({ length: 16 }, (_, i) => ({ id: String(i + 1), url: `/photos/photo-${i + 1}.webp` }));
  const mocks = photoMocks();
  const result = await loadAllGiftPhotos(photos, { ...mocks.options, concurrency: 4 });
  const loaded = result.loadedPhotos;
  assert.equal(result.failures.length, 0);
  assert.equal(loaded.length, 16);
  assert.deepEqual(loaded.map(photo => photo.id), photos.map(photo => photo.id));
  loaded.forEach(photo => photo.release());
  assert.equal(mocks.released.length, 16);
});

test('the soundtrack is fetched, MIME checked and retained as a local playback URL', async () => {
  const url = 'https://example.invalid/audio/christmas-loop.mp3';
  const result = await loadGiftMusic(url, {
    async fetchFn(requested) {
      assert.equal(requested, url);
      return new Response(new Blob(['mp3'], { type: 'audio/mpeg' }), {
        headers: { 'content-type': 'audio/mpeg' },
      });
    },
    createObjectURL: blob => `blob:soundtrack:${blob.size}`,
  });
  assert.equal(result.sourceUrl, url);
  assert.equal(result.url, 'blob:soundtrack:3');
  result.release();
  await assert.rejects(loadGiftMusic(`${url}?bad-mime=1`, {
    fetchFn: async () => new Response('<html></html>', { headers: { 'content-type': 'text/html' } }),
    pause: async () => {},
  }), /返回的文件类型不正确/);
});

test('the deployed MP3 is accepted when the static host labels it audio/mp3', async () => {
  const soundtrack = await loadGiftMusic('/audio/christmas-loop.mp3?audio-mime-check', {
    async fetchFn() {
      return new Response(new Blob(['mp3'], { type: 'audio/mp3' }), {
        headers: { 'content-type': 'audio/mp3' },
      });
    },
    createObjectURL: () => 'blob:audio-mp3',
  });
  assert.equal(soundtrack.url, 'blob:audio-mp3');
});
