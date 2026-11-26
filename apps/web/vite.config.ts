import path from 'node:path';
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

const API = process.env.VITE_DEV_API_PROXY ?? 'http://localhost:4000';

export default defineConfig({
  plugins: [react()],
  resolve: { alias: { '@srinivasa/shared': path.resolve(__dirname, '../../packages/shared/src/index.ts') } },
  server: {
    port: 5173,
    strictPort: true,
    // Same-origin in development: the browser talks to Vite, Vite forwards to the API.
    proxy: { '/api': API, '/media': API },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    css: false,
  },
});
