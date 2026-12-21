import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      // La API corre en el puerto 3001; en desarrollo todo pasa por Vite.
      '/api': 'http://localhost:3001',
    },
  },
});
