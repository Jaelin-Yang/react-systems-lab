import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { copyFileSync } from 'node:fs';
import { fileURLToPath, URL } from 'node:url';
import { visualizer } from 'rollup-plugin-visualizer';

// https://vite.dev/config/
export default defineConfig({
  // T31 裁定 2a：GitHub Pages 部署于子路径 /react-systems-lab/。
  // 默认 '/'（dev 与本地测试走根路径，行为不变）；部署构建注入 VITE_BASE=/react-systems-lab/，
  // 与 .github/workflows/deploy.yml 同源。
  base: process.env.VITE_BASE ?? '/',
  plugins: [
    react(),
    // T31 SPA fallback（裁定 2a）：GitHub Pages 无服务器端重写，刷新/直访子路由
    // （如 /react-systems-lab/users）会落到 404.html —— 内容复制自 index.html，
    // 资源引用为绝对子路径，任意路由深度均可加载，再由 Router basename 归位。
    {
      name: 'spa-404-fallback',
      apply: 'build',
      closeBundle() {
        const distDir = fileURLToPath(new URL('./dist/', import.meta.url));
        copyFileSync(`${distDir}index.html`, `${distDir}404.html`);
      },
    },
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
