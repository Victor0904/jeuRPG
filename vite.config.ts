import { defineConfig } from 'vite';
export default defineConfig({
  base: './',
  // hmr coupé : plusieurs outils partagent le même serveur, une page ne doit pas se recharger en plein test
  server: { hmr: false, host: '127.0.0.1' },
  build: { target: 'es2022', chunkSizeWarningLimit: 3000, assetsInlineLimit: 0, rollupOptions: { input: ['index.html', 'lab.html'] } },
});
