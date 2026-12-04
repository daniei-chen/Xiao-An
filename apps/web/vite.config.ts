import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  base: './',
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/react') || id.includes('node_modules/react-dom')) {
            return 'vendor-react';
          }
          if (id.includes('node_modules/lucide-react')) {
            return 'vendor-icons';
          }
          if (id.includes('idiomData')) {
            return 'data-idioms';
          }
          if (id.includes('markLecture')) {
            return 'data-mark-lecture';
          }
          if (id.includes('shenlun')) {
            return 'data-shenlun';
          }
          if (id.includes('theory')) {
            return 'data-theory';
          }
          // math.js / cognitive.js are shared by the entry and the lazy pages. Without an explicit
          // chunk name Rollup folds them into data-shenlun (shenlun.ts imports shuffleArray), which
          // drags the whole Shenlun bank into the first screen just to get the speed-drill helpers.
          const file = id.split(/[\\/]/).pop() ?? '';
          if ((file === 'math.js' || file === 'cognitive.js') && id.includes('esm')) {
            return 'core-base';
          }
        },
      },
    },
  },
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:3870',
        changeOrigin: true,
      },
    },
  },
});
