/// <reference types="vitest" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'node:path';

const external = ['react', 'react-dom', 'react/jsx-runtime', 'react-dom/client'];

export default defineConfig({
  plugins: [react()],
  build: {
    target: 'es2020',
    sourcemap: true,
    cssCodeSplit: false,
    lib: {
      entry: {
        index: resolve(__dirname, 'src/index.ts'),
        core: resolve(__dirname, 'src/core/index.ts'),
        fixtures: resolve(__dirname, 'src/fixtures/index.ts'),
      },
      formats: ['es'],
      cssFileName: 'style',
    },
    rollupOptions: {
      external: (id) => external.includes(id),
      output: {
        chunkFileNames: 'chunks/[name]-[hash].js',
        // The React entry is client-only (hooks, portals). The directive lets React Server
        // Components frameworks import it from server files; `/core` and `/fixtures` stay plain.
        banner: (chunk) => (chunk.isEntry && chunk.name === 'index' ? "'use client';" : ''),
      },
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./tests/setup.ts'],
    css: false,
    restoreMocks: true,
  },
});
