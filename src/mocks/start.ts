import { HEALTH_PATH } from './handlers/health';

/**
 * dev 下启动 MSW Mock（T06 环境开关）：
 *  - 生产构建默认不启动（非 dev 直接返回）；
 *  - VITE_ENABLE_MSW=false 可显式关闭；
 *  - 启动后发一次 /api/health 探测，Network 面板立即可见模拟 HTTP 请求（AC-1）。
 */
export async function startMock(): Promise<void> {
  if (!import.meta.env?.DEV) return;
  if (import.meta.env?.VITE_ENABLE_MSW === 'false') return;

  const { worker } = await import('./browser');
  await worker.start({ onUnhandledFrame: 'bypass' });

  // dev 探测请求：失败不影响应用启动
  void fetch(HEALTH_PATH).catch(() => {});
}
