import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// GitHub Pages için base path — repo adıyla eşleşmeli
// github.com/hamdify/sismik-kimlik-kart-generator → base = '/sismik-kimlik-kart-generator/'
// Lokalde 'npm run dev' bunu otomatik handle eder
export default defineConfig({
  plugins: [react()],
  base: process.env.NODE_ENV === 'production' ? '/sismik-kimlik-kart-generator/' : '/',
});
