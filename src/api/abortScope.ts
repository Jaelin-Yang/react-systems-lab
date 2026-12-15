/**
 * 「新输入取消旧请求」竞态控制（BETE-26 / T09）——工具级机制，不依赖 React。
 *
 * 机制（两层防护）：
 *  1. 取消层：每次 `begin()` 视作一次"新输入"，先 abort 上一轮在途请求的
 *     AbortController，再发出本轮 `signal`；signal 原样传入统一 Client
 *     （`get(url, { signal })`），被中止的请求由 `request()` 归一为
 *     `ApiError(kind='cancel')` —— 与 business/http/timeout/network 严格分型，
 *     不呈现为普通业务失败（AC-1）。
 *  2. 过期层：即使响应已到达落地边界（如请求未挂 signal、或响应先于取消到达），
 *     结果落地前用 `run.isCurrent()` 复查，过期结果直接丢弃 ——
 *     最终结果恒为最新一次输入（AC-2）。
 *
 * 组件卸载与请求生命周期：
 *  - React 卸载组件只停止渲染，**不会**自动取消已发出的请求；在途请求完成后
 *    回调可能更新已卸载组件的状态。卸载清理应在 effect cleanup 中调用
 *    `scope.abort()`（本工具为普通对象，也可在组件外创建、跨渲染复用）。
 *  - `abort()` 后作用域仍可 `begin()` 新一轮，语义等价于"重新进入场景"。
 *
 * 与 T10 TanStack Query 的关系：Query 路径由 `useQuery` 的内置 signal + Query Key
 * 语义接管（spec 裁定 1：页面接线留 T17–T20）；本工具服务于命令式 / 非 Query 调用
 * （搜索输入、Playground 实验等场景的机制级复用）。
 *
 * 用法：
 * ```ts
 * const scope = createAbortScope();
 *
 * async function search(q: string): Promise<void> {
 *   const run = scope.begin(); // 新输入 → 旧请求被取消
 *   try {
 *     const rows = await get<Row[]>('/api/search', { params: { q }, signal: run.signal });
 *     if (!run.isCurrent()) return; // 过期结果不覆盖最新结果
 *     setRows(rows);
 *   } catch (err) {
 *     if (err instanceof ApiError && err.kind === 'cancel') return; // 取消不是失败
 *     throw err;
 *   }
 * }
 *
 * // 组件卸载 / 离开场景：
 * useEffect(() => () => scope.abort(), []);
 * ```
 */

/** 一轮请求的句柄：本轮取消信号 + 过期复查。 */
export interface RequestRun {
  /** 传给统一 Client 的取消信号（`ApiRequestConfig.signal`）。 */
  readonly signal: AbortSignal;
  /** 本轮是否仍为最新（未被新 `begin()` 取代、未被 `abort()` 中止）。结果落地前复查。 */
  isCurrent(): boolean;
}

/** 竞态控制作用域：一次 `begin()` 对应一次"新输入"。 */
export interface AbortScope {
  /** 开始新一轮：中止上一轮在途请求，返回本轮句柄。 */
  begin(): RequestRun;
  /** 中止全部在途请求并使当前轮过期（组件卸载 / 离开场景的清理入口）。 */
  abort(): void;
}

/**
 * 创建竞态控制作用域（工具级，零依赖，可在组件外创建）。
 * 实现要点：`isCurrent()` 直接读本轮 signal 的 aborted 状态 ——
 * 新一轮 `begin()` 与 `abort()` 都会置位，无需额外的轮次计数。
 */
export function createAbortScope(): AbortScope {
  let controller: AbortController | null = null;
  return {
    begin() {
      controller?.abort();
      const next = new AbortController();
      controller = next;
      return {
        signal: next.signal,
        isCurrent: () => !next.signal.aborted,
      };
    },
    abort() {
      controller?.abort();
      controller = null;
    },
  };
}
