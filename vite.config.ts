import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';

// `npm run build` → dist/ for GitHub Pages (served from /room-planner/).
// `npm run build:single` → dist-single/room-planner.html, one self-contained offline file.
// vite-plugin-singlefile inlines dynamic imports, so the lazy 3D view is inlined in that build.
export default defineConfig(({ mode }) => {
  const single = mode === 'single';
  return {
    base: single ? './' : '/room-planner/',
    plugins: [react(), ...(single ? [viteSingleFile({ removeViteModuleLoader: true })] : [])],
    build: single
      ? { outDir: 'dist-single', emptyOutDir: true, chunkSizeWarningLimit: 4000, rollupOptions: { input: 'index.html' } }
      : { outDir: 'dist', emptyOutDir: true, chunkSizeWarningLimit: 1200 },
    test: { include: ['src/**/*.test.ts'], environment: 'node' },
  };
});
