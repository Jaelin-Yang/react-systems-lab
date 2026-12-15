/**
 * QueryClient 策略（T10 / AC-3）：全部默认值显式写死并注明理由 ——
 * 不依赖库的隐式默认（staleTime=0 每次挂载都打网络、retry=3 次不看错误类型）。
 * 页面经 Provider 消费 createQueryClient() 实例（Provider 接线在 T12）。
 */
import { QueryClient, type QueryClientConfig } from '@tanstack/react-query';
import { ApiError } from './errors';

/**
 * staleTime = 30s：列表/详情非强实时，30s 内重复挂载、筛选回切不打网络；
 * 数据新鲜度靠 CRUD 后的 invalidateQueries 精准失效保证，不靠缩短 staleTime。
 */
export const QUERY_STALE_TIME = 30_000;

/**
 * gcTime = 5min：离开页面后缓存保留 5 分钟，回切即时渲染；
 * 时限有界，内存占用可控（不设 Infinity 防止长会话无限增长）。
 */
export const QUERY_GC_TIME = 5 * 60_000;

/** 单个查询最大重试次数（首次尝试之外）：2 次，配合指数退避。 */
export const QUERY_MAX_RETRY = 2;

/** 重试退避上界（毫秒）。 */
export const QUERY_MAX_RETRY_DELAY = 8_000;

/**
 * 重试判定（裁定 3 + ApiError 错误分型）：
 *  - **401 不重试** —— 凭证失效重试只会放大并发 401（401 闩锁下亦无意义）；
 *  - 其余 4xx（404 等）确定性失败，不重试；
 *  - business（信封拒绝）/ cancel（已取消）/ token（凭证注入失败）不重试；
 *  - 5xx / network / timeout 是瞬时故障 → 重试；
 *  - 达到 QUERY_MAX_RETRY 上限后停止；非 ApiError 来源不明，不盲目重试。
 */
export function shouldRetryQuery(failureCount: number, error: unknown): boolean {
  if (failureCount >= QUERY_MAX_RETRY) return false;
  if (error instanceof ApiError) {
    if (error.kind === 'http') {
      return error.status !== undefined && error.status >= 500;
    }
    return error.kind === 'network' || error.kind === 'timeout';
  }
  return false;
}

/** 重试退避：1s → 2s → 4s，封顶 8s（给服务端喘息，避免请求风暴）。 */
export function retryDelayQuery(failureCount: number): number {
  return Math.min(1000 * 2 ** failureCount, QUERY_MAX_RETRY_DELAY);
}

/**
 * 默认策略快照（测试断言用；注释即各值的「理由」，AC-3）。
 * 变更默认不重试：POST/PUT/DELETE 非幂等，盲目重试可能重复提交，
 * 失败交由调用方 UI 决定（显式重试按钮）。
 */
export const QUERY_DEFAULTS = {
  queries: {
    staleTime: QUERY_STALE_TIME,
    gcTime: QUERY_GC_TIME,
    retry: shouldRetryQuery,
    retryDelay: retryDelayQuery,
  },
  mutations: {
    retry: false,
  },
} as const;

/**
 * 创建 QueryClient：默认策略为本文件显式配置，overrides 逐字段覆盖
 * （测试常传 retryDelay=0 加速；生产不传）。
 */
export function createQueryClient(overrides: QueryClientConfig = {}): QueryClient {
  return new QueryClient({
    ...overrides,
    defaultOptions: {
      queries: { ...QUERY_DEFAULTS.queries, ...overrides.defaultOptions?.queries },
      mutations: { ...QUERY_DEFAULTS.mutations, ...overrides.defaultOptions?.mutations },
    },
  });
}

/**
 * 应用单例（T12）：AppProviders 挂载这一实例（策略仍全部来自本文件）。
 * 测试渲染后 `appQueryClient.clear()` 取消 gcTime 定时器 —— SSR 渲染会建 Query
 * 并挂 5min gc 定时器，不清会拖住 node 事件循环（同 queries.test.mjs 的 client.clear()）。
 */
export const appQueryClient = createQueryClient();
