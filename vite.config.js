import { defineConfig } from 'vite';
export default defineConfig({ build: { target: 'es2022', chunkSizeWarningLimit: 900, assetsInlineLimit: 2048 }, server: { host: '127.0.0.1', port: 4310, strictPort: true }, preview: { host: '127.0.0.1', port: 4311, strictPort: true } });
