import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// MediaPipe WASM and the face landmarker model are copied/downloaded into
// public/mediapipe by scripts/setup-assets.mjs (runs before dev and build),
// so they are served from the same origin at runtime.
export default defineConfig({
  // Relative base: works at a domain root and on GitHub Pages (/<repo>/).
  base: './',
  plugins: [react()],
  server: {
    // Camera access needs a secure context. localhost counts as secure.
    host: 'localhost',
    port: 5173,
  },
  build: {
    target: 'es2022',
    sourcemap: false,
  },
});
