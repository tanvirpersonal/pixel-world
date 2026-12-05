import { defineConfig } from 'vite';

/** Standalone Mountain Engine demo. Separate from the game build: `npm run demo:mountain`. */
export default defineConfig({
  base: './',
  server: { host: '0.0.0.0', port: 3100, allowedHosts: true },
  build: {
    outDir: 'dist-mountain-demo',
    emptyOutDir: true,
    rollupOptions: { input: 'mountain-demo.html' },
  },
});
