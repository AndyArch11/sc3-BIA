import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// https://vite.dev/config/
export default defineConfig(({ mode }) => ({
  plugins: [react()],
  base: './',
  cacheDir: mode === 'e2e' ? 'node_modules/.vite-e2e' : 'node_modules/.vite',
  optimizeDeps: {
    include: ['exceljs-community'],
  },
  resolve: {
    alias: {
      'exceljs-community': 'exceljs-community/dist/exceljs.min.js',
    },
  },
  server: {
    port: 3000,
    host: true, // Listens on all local IPs (0.0.0.0) avoiding localhost IPv6 resolution delays on Windows
  },
  build: {
    chunkSizeWarningLimit: 1200,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules')) {
            if (
              id.includes('react') ||
              id.includes('react-dom') ||
              id.includes('react-router') ||
              id.includes('react-select')
            ) {
              return 'vendor';
            }
          }
        },
      },
    },
  },
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: './src/setupTests.js',
  },
}));
