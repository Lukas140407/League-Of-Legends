import { defineConfig } from 'vite';

export default defineConfig({
  // Relativ base gjør at appen fungerer både lokalt og under GitHub Pages.
  base: './',
  build: {
    rolldownOptions: {
      input: ['index.html', 'tycoon.html'],
    },
  },
});
