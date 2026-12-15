import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath, URL } from 'node:url';

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      // ESM-safe equivalent of path.resolve(__dirname, './src')
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  server: {
    port: 5173,
    // 显式绑定 IPv4 回环：macOS 上 localhost 优先解析为 ::1，而 QA 测试用
    // http://127.0.0.1:<port> 探活，默认只听 ::1 会导致测试等待超时。
    host: '127.0.0.1',
  },
  build: {
    target: 'es2020',
  },
});
