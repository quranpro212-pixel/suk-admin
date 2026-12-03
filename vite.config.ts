import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath, URL } from 'node:url';
import { defineConfig, loadEnv } from 'vite';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const apiOrigin = env.API_ORIGIN || 'http://127.0.0.1:4100';

  return {
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
      // Monorepo safety: never bundle two copies of React (hooks would break).
      dedupe: ['react', 'react-dom'],
    },
    server: {
      port: 5173,
      strictPort: true,
      // Dev equivalent of api/proxy.ts on Vercel: same-origin /api/v1 so the admin
      // refresh cookie is first-party.
      proxy: {
        '/api/v1': { target: apiOrigin, changeOrigin: false },
      },
    },
    preview: {
      port: 5173,
      proxy: {
        '/api/v1': { target: apiOrigin, changeOrigin: false },
      },
    },
    build: {
      // Generated for error tracking uploads, but not referenced from the served bundle.
      sourcemap: 'hidden',
      target: 'es2022',
    },
  };
});
