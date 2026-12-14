import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

// Use relative base './' by default so the production bundle works from any
// GitHub Pages repository path (e.g. https://<user>.github.io/<repo>/) or custom domain.
export default defineConfig({
  base: process.env.VITE_BASE_PATH || './',
  plugins: [react()],
  build: {
    outDir: 'dist',
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks: {
          vendor: ['react', 'react-dom', 'framer-motion', 'lucide-react'],
        },
      },
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    include: ['src/tests/**/*.test.ts'],
  },
});
