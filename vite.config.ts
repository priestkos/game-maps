import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// Base path matches the GitHub Pages project URL: https://priestkos.github.io/game-maps/
export default defineConfig({
  base: '/game-maps/',
  plugins: [react(), tailwindcss()],
  build: {
    target: 'es2020',
    chunkSizeWarningLimit: 900,
  },
});
