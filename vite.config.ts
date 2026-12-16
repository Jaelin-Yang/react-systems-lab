import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath, URL } from 'node:url';
import { visualizer } from 'rollup-plugin-visualizer';

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    // T24 构建分析（裁定 2 白名单唯一工具）：默认构建零副作用，
    // 仅 `ANALYZE=1 npm run build` 时产出 docs/performance/rollup-visualizer.html。
    ...(process.env.ANALYZE
      ? [
          visualizer({
            filename: 'docs/performance/rollup-visualizer.html',
            title: 'React Systems Lab — bundle 构成（BETE-31 T24）',
            template: 'treemap',
            gzipSize: true,
          }),
        ]
      : []),
  ],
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
