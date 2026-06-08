import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// GitHub Pages için base path — repo adın ne ise burası onunla eşleşmeli
// Örnek: github.com/hamdi/sismik-kimlik → base = '/sismik-kimlik/'
// Lokalde 'npm run dev' bunu otomatik handle eder
export default defineConfig({
  plugins: [react()],
  base: process.env.NODE_ENV === 'production' ? '/sismik-kimlik/' : '/',
});
