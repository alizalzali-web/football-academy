import { fileURLToPath, URL } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

export default defineConfig(({ mode }) => {
  const { PITCHPRO_API_PROXY } = loadEnv(mode, process.cwd(), 'PITCHPRO_');
  return {
    plugins: [react(), tailwindcss()],
    resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
    build: {
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (/\/node_modules\/(react|react-dom|scheduler)\//.test(id)) return 'react-runtime';
          },
        },
      },
    },
    server: {
      proxy: PITCHPRO_API_PROXY ? { '/api': { target: PITCHPRO_API_PROXY, changeOrigin: true } } : undefined,
    },
  };
});
