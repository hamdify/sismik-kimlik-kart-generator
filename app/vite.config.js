import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// GitHub Pages için base path — repo adıyla eşleşmeli
// github.com/hamdify/sismik-kimlik-kart-generator → base = '/sismik-kimlik-kart-generator/'
// Dev sunucusu da bu base'i kullanır: http://localhost:5173/sismik-kimlik-kart-generator/
// (Vite, kökten gelen isteği otomatik olarak base'e yönlendirir)
export default defineConfig({
  plugins: [react()],
  base: '/sismik-kimlik-kart-generator/',
});
