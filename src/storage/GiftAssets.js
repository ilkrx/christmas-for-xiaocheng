const RETRY_LIMIT = 3;
const REQUEST_TIMEOUT_MS = 30000;
const loadedPhotoCache = new WeakMap();
const loadedMusicCache = new Map();

async function fetchAsset(url, expectedType, {
  fetchFn = globalThis.fetch,
  timeoutMs = REQUEST_TIMEOUT_MS,
  retries = RETRY_LIMIT,
  pause = ms => new Promise(resolve => setTimeout(resolve, ms)),
  onRetry = () => {},
} = {}) {
  let lastError;
  for (let attempt = 1; attempt <= retries; attempt += 1) {
    try {
      const response = await fetchFn(url, {
        cache: 'force-cache',
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const contentType = response.headers.get('content-type') || '';
      const normalizedType = contentType.toLowerCase().split(';')[0].trim();
      const matchesType = expectedType === 'audio/mpeg'
        ? /^audio\/(?:mpeg|mp3|mpg)$/.test(normalizedType)
        : normalizedType.includes(expectedType);
      if (!matchesType) {
        throw new Error(`返回的文件类型不正确（${contentType || '未知'}）`);
      }
      const blob = await response.blob();
      if (!blob.size) throw new Error('下载的文件为空');
      return blob;
    } catch (error) {
      lastError = error;
      if (attempt === retries) break;
      onRetry(attempt + 1, retries, error);
      await pause(600 * 2 ** (attempt - 1));
    }
  }
  throw new Error(`下载失败：${url.split('/').pop()}；${lastError?.message || '网络暂时不可用'}`, { cause: lastError });
}

export async function loadGiftPhoto(photo, options = {}) {
  const previous = loadedPhotoCache.get(photo);
  if (previous) return previous;
  const loading = loadPhotoResource(photo, options);
  loadedPhotoCache.set(photo, loading);
  try {
    return await loading;
  } catch (error) {
    loadedPhotoCache.delete(photo);
    throw error;
  }
}

async function loadPhotoResource(photo, options) {
  const blob = await fetchAsset(photo.url, 'image/webp', options);
  const makeUrl = options.createObjectURL || (value => URL.createObjectURL(value));
  const revokeUrl = options.revokeObjectURL || (url => URL.revokeObjectURL(url));
  const image = options.createImage?.() || new Image();
  const objectUrl = makeUrl(blob);
  try {
    image.src = objectUrl;
    await image.decode();
    if (!image.naturalWidth || !image.naturalHeight) throw new Error('照片解码后没有图像尺寸');
    return { ...photo, url: objectUrl, image, release: () => revokeUrl(objectUrl) };
  } catch (error) {
    revokeUrl(objectUrl);
    throw error;
  }
}

export async function loadGiftMusic(url, options = {}) {
  const previous = loadedMusicCache.get(url);
  if (previous) return previous;
  const loading = loadMusicResource(url, options);
  loadedMusicCache.set(url, loading);
  try {
    return await loading;
  } catch (error) {
    loadedMusicCache.delete(url);
    throw error;
  }
}

async function loadMusicResource(url, options) {
  const blob = await fetchAsset(url, 'audio/mpeg', options);
  const makeUrl = options.createObjectURL || (value => URL.createObjectURL(value));
  const revokeUrl = options.revokeObjectURL || (objectUrl => URL.revokeObjectURL(objectUrl));
  const objectUrl = makeUrl(blob);
  return { url: objectUrl, sourceUrl: url, release: () => revokeUrl(objectUrl) };
}

export async function loadAllGiftPhotos(photos, options = {}) {
  const concurrency = Math.max(1, Math.min(options.concurrency || 4, photos.length || 1));
  const loaded = Array(photos.length);
  const failures = [];
  let nextIndex = 0;

  const worker = async () => {
    while (nextIndex < photos.length) {
      const index = nextIndex++;
      try {
        loaded[index] = await loadGiftPhoto(photos[index], {
          ...options,
          onRetry: (attempt, limit, error) => options.onRetry?.(index, attempt, limit, error),
        });
        options.onPhotoLoaded?.(index, loaded[index]);
      } catch (error) {
        failures.push({ index, error });
      }
    }
  };

  await Promise.all(Array.from({ length: concurrency }, worker));
  if (failures.length) {
    failures.sort((a, b) => a.index - b.index);
    return { loadedPhotos: loaded.filter(Boolean), failures, total: photos.length };
  }
  return { loadedPhotos: loaded, failures: [], total: photos.length };
}
