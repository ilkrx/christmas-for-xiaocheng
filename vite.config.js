import { defineConfig } from 'vite';
import { cp, mkdir, copyFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const fromProject = path => fileURLToPath(new URL(path, import.meta.url));

export default defineConfig({
  base: './',
  // Publish only this gift's photos and soundtrack; camera models and the
  // original selectable audio are not part of the deployed website.
  publicDir: false,
  build: {
    rollupOptions: {
      output: { manualChunks: { three: ['three'] } },
    },
  },
  plugins: [{
    name: 'fixed-gift-assets',
    async closeBundle() {
      await mkdir(fromProject('./dist/audio'), { recursive: true });
      await cp(fromProject('./public/photos'), fromProject('./dist/photos'), { recursive: true });
      await copyFile(fromProject('./public/audio/christmas-loop.mp3'), fromProject('./dist/audio/christmas-loop.mp3'));
    },
    configureServer(server) {
      // Vite's public middleware is disabled above; keep the same asset URLs
      // available during development using Vite's own static file handler.
      server.middlewares.use(async (request, response, next) => {
        const pathname = new URL(request.url, 'http://localhost').pathname;
        if (/^\/photos\/photo-\d{2}\.webp$/.test(pathname) || pathname === '/audio/christmas-loop.mp3') {
          request.url = `/public${request.url}`;
        }
        next();
      });
    },
  }],
  server: {
    host: '127.0.0.1',
    port: 5173,
  },
});
