/**
 * Query Key 约定（T10 / AC-3 的代码注释入口；docs 收尾提交补全文档）。
 *
 * 结构：`[域, 资源, 变体, ...参数]` —— 层级前缀即失效边界：
 * ```ts
 * productKeys.all        = ['products']               // 域（一般不直接使用）
 * productKeys.lists()    = ['products', 'list']       // 所有列表变体
 * productKeys.list(p)    = ['products', 'list', p]    // 单个参数组合（p 为完整参数对象）
 * productKeys.detail(id) = ['products', 'detail', id] // 单条详情
 * ```
 *
 * 规则：
 *  1. 参数对象（搜索 q、分页 page/pageSize、筛选 category/status）**整体**进 Key ——
 *     不同参数 = 不同缓存条目，互不串写（AC-5）；
 *  2. 失效一律用前缀：`invalidateQueries({ queryKey: productKeys.lists() })`
 *     只打列表变体；禁止整域 `['products']` 一把梭（会连带清掉详情缓存）；
 *  3. Key 工厂按资源分组导出，业务代码禁止散落裸数组字面量。
 */
import type { ProductListParams } from './products';
import type { TrendRange } from './dashboard';
import type { UserListParams } from './users';

export const productKeys = {
  /** 域级前缀（仅作分组，不直接查询/失效）。 */
  all: ['products'] as const,
  /** 所有列表变体（create/update/delete 后精准失效的边界）。 */
  lists: () => ['products', 'list'] as const,
  /** 单个参数组合：参数对象整体进 Key，参数变化即新缓存条目。 */
  list: (params: ProductListParams) => ['products', 'list', params] as const,
  /** 单条详情。 */
  detail: (id: string) => ['products', 'detail', id] as const,
};

/**
 * Dashboard Query Keys（T17 / AC-1）：
 *  - 刷新数据 = `invalidateQueries({ queryKey: dashboardKeys.all })` 三区齐拉；
 *  - 7/30 天切换只换 trend Key —— 统计卡与活动列表缓存不动（AC-2「只重拉图表区」）。
 */
export const dashboardKeys = {
  /** 域级前缀：整页刷新的失效边界。 */
  all: ['dashboard'] as const,
  /** 统计卡。 */
  stats: () => ['dashboard', 'stats'] as const,
  /** 趋势：range 进 Key，不同范围互不串缓存。 */
  trend: (range: TrendRange) => ['dashboard', 'trend', range] as const,
  /** 最近活动。 */
  activities: () => ['dashboard', 'activities'] as const,
};

/**
 * 用户 Query Keys（T18 / AC-3）：
 *  - 列表参数（q/role/status/sortOrder/page/pageSize）整体进 Key ——
 *    不同参数组合 = 不同缓存条目，互不串写；
 *  - 增删改后一律前缀失效 `userKeys.lists()`（只打列表变体，规则同 productKeys）。
 */
export const userKeys = {
  /** 域级前缀（仅作分组，不直接查询/失效）。 */
  all: ['users'] as const,
  /** 所有列表变体：CRUD 后精准失效的边界。 */
  lists: () => ['users', 'list'] as const,
  /** 单个参数组合：参数对象整体进 Key。 */
  list: (params: UserListParams) => ['users', 'list', params] as const,
};
