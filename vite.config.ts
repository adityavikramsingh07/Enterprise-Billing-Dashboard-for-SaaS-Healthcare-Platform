import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react()],
  build: { chunkSizeWarningLimit: 900 },
  server: {
    port: 5173,
    // The React app calls /api; in development that goes to the Express server.
    proxy: { '/api': 'http://127.0.0.1:3001' },
  },
});
