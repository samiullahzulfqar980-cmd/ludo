import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base './' is essential for Capacitor: the built app is served from
// https://localhost (Android) / capacitor://localhost (iOS), not a sub-path.
export default defineConfig({
  plugins: [react()],
  base: './',
  server: {
    allowedHosts: true,
    host: '0.0.0.0',
    port: 5173,
    // Single-threaded lite Stockfish needs no COOP/COEP isolation, but send
    // the headers anyway so a future multi-threaded engine would work too.
    headers: {
      'Cross-Origin-Opener-Policy': 'same-origin',
      'Cross-Origin-Embedder-Policy': 'require-corp',
    },
  },
  preview: {
    allowedHosts: true,
    host: '0.0.0.0',
    port: 5173,
    headers: {
      'Cross-Origin-Opener-Policy': 'same-origin',
      'Cross-Origin-Embedder-Policy': 'require-corp',
    },
  },
  worker: { format: 'es' },
});
