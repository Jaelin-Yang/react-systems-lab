/**
 * dev MSW 启动门闩（BETE-28 QA Bug②）：
 * Service Worker 接管前发出的首个 /api 请求会旁路真实网络（本仓库无后端，
 * 非信封响应 → ApiError 4xx 不重试 → 页面永久「加载失败」）。
 *  - 非 dev（生产构建 / node 测试：tsx-loader 不注入 import.meta.env → DEV 为假）
 *    模块求值即放行，不依赖 initDevMsw 被调用，node 侧请求不挂死；
 *  - dev 由 app 层唯一 MSW 启动点 initDevMsw 在 startMock 完成（含失败兜底）后放行，
 *   `request()` 首拉前 await 本门闩，杜绝与 SW claim 的冷启动竞态。
 * 门闩只 resolve 不 reject（失败路径同样放行，接口回退真实请求）。
 */
let releaseGate: () => void = () => {};

export const mswReady: Promise<void> = new Promise<void>((resolve) => {
  releaseGate = resolve;
});

// 非 dev 且未显式开启 MSW → 立即放行（常规生产 / node 测试）；
// dev 与「VITE_ENABLE_MSW=true 的生产 Demo」等 initDevMsw → startMock 完成后放行（裁定 3a）。
if (!import.meta.env?.DEV && import.meta.env?.VITE_ENABLE_MSW !== 'true') releaseGate();

/** 放行门闩（幂等，resolve 二次调用无效果）。 */
export function releaseMswReady(): void {
  releaseGate();
}
