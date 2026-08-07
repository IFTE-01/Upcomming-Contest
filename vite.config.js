import { defineConfig, loadEnv } from 'vite';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');

  return {
    plugins: [
      tailwindcss(),
    ],
    server: {
      proxy: {
        '/api/contests': {
          target: 'https://clist.by',
          changeOrigin: true,
          rewrite: () => 
            `/api/v4/contest/?limit=800&username=${env.VITE_CLIST_USERNAME || ''}&api_key=${env.VITE_CLIST_API_KEY || ''}&order_by=-start`
        }
      }
    }
  };
});