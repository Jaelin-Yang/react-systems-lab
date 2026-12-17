import { HEALTH_PATH } from './handlers/health';

/**
 * MSW Mock 启动（T06 环境开关；T31 裁定 3a 生产演示口径）：
 *  - dev 默认启动；`VITE_ENABLE_MSW=false` 可显式关闭；
 *  - 生产构建仅当 `VITE_ENABLE_MSW=true` 显式启用（GitHub Pages Demo 构建注入，
 *    mock 数据随包公开、无密钥）—— 常规生产构建默认关闭、不启动分支；
 *  - worker URL 与探测请求按 `VITE_API_BASE_URL` / `BASE_URL` 对齐部署子路径
 *    （子路径下 SW scope 为 /react-systems-lab/，根路径请求不会被拦截）；
 *  - 启动后发一次 health 探测，Network 面板立即可见模拟 HTTP 请求（AC-1）。
 */
export async function startMock(): Promise<void> {
  // 裁定 3a 早退：非 dev 且未显式开启 → 不启动；显式 false 在任何环境一律关闭
  if (!import.meta.env?.DEV && import.meta.env?.VITE_ENABLE_MSW !== 'true') return;
  if (import.meta.env?.VITE_ENABLE_MSW === 'false') return;

  const { worker } = await import('./browser');
  await worker.start({
    onUnhandledFrame: 'bypass',
    // 子路径部署下默认的根路径 /mockServiceWorker.js 不在 SW scope 内，
    // 按 BASE_URL 定位（dev 下 BASE_URL='/'，与原默认行为一致）
    serviceWorker: { url: `${import.meta.env?.BASE_URL ?? '/'}mockServiceWorker.js` },
  });

  // 探测请求随 API 前缀对齐（dev 无前缀 = /api/health）；失败不影响应用启动
  const apiBase = import.meta.env?.VITE_API_BASE_URL ?? '';
  void fetch(apiBase ? `${apiBase}${HEALTH_PATH}` : HEALTH_PATH).catch(() => {});
}
