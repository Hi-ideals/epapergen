import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import path from 'node:path';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const api = env.VITE_API_PROXY || 'http://127.0.0.1:5000';
  return {
    plugins: [react(), tailwindcss()],
    resolve: { alias: { '@shared': path.resolve(__dirname, '../shared') } },
    server: {
      port: 5173,
      fs: { allow: [path.resolve(__dirname, '..')] },
      proxy: {
        // xfwd: pass the visitor's IP on to the API (shown in Super admin → Activity)
        '/api': { target: api, xfwd: true },
        '/uploads': api,
        '/media': api,
      },
    },
    build: { chunkSizeWarningLimit: 2000 },
  };
});
