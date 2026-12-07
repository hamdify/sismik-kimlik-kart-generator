import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Relative base: every asset and data URL is resolved against the page
// itself, so the build works at any path. That keeps the app independent
// of the repository name, which is what the GitHub Pages URL is built
// from, and renaming the repository no longer breaks the deployment.
export default defineConfig({
  plugins: [react()],
  base: './',
});
