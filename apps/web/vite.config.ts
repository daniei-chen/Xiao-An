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
          if (id.includes('shenlun') || id.includes('theory')) {
            return 'data-shenlun-theory';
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
