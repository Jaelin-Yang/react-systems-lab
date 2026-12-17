/**
 * dev MSW 初始化（T12）：原先散在 main.tsx，随 Provider 组合一并封装。
 * 开关行为与迁移前完全一致：
 *  - 默认仅 DEV 生效；T31 裁定 3a：VITE_ENABLE_MSW=true 时生产构建
 *    （GitHub Pages Demo）也启动 —— 两处条件保持一致，startMock 内复判；
 *  - VITE_ENABLE_MSW=false 显式关闭（startMock 内判定，本层不重复实现）；
 *  - 启动失败不阻塞应用：console.error 可见，接口回退真实请求。
 * BETE-28 QA Bug②：startMock 完成（含失败兜底）后放行 mswReady 门闩 ——
 * request() 首拉前 await，等 Service Worker 接管再发请求，防旁路真实网络。
 */
import { releaseMswReady } from '@/api/mswGate';

export function initDevMsw(): void {
  // 裁定 3a：非 dev 且未显式开启 → 不初始化（与 startMock 早退条件一致）
  if (!import.meta.env?.DEV && import.meta.env?.VITE_ENABLE_MSW !== 'true') return;
  void import('@/mocks/start')
    .then(({ startMock }) => startMock())
    .catch((error: unknown) => {
      console.error('[providers] MSW Mock 启动失败，接口将回退真实请求', error);
    })
    .finally(() => {
      releaseMswReady();
    });
}
