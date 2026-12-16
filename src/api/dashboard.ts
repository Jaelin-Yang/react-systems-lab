/**
 * Dashboard 域 service（T17）：统计 / 趋势 / 活动三类读取，统一走 client.ts 单一入口。
 *  - 页面/组件不直接发请求，也不 import Mock —— 数据一律经 HTTP（MSW 或真实后端）；
 *  - 本层只定义接口契约与请求函数，缓存编排在 features/dashboard/hooks/queries.ts；
 *  - 类型即页面展示契约（StatKey ↔ 图标/语义色映射在 DashboardView 内收敛）。
 */
import { get } from './client';
import type { ApiRequestConfig } from './types';

/**
 * 趋势语义色（与 TrendBadge 的 TrendTone 同值联合；api 层不反向依赖
 * components，故在此独立声明，结构一致性由消费方赋值处 tsc 保证）。
 */
export type StatTone = 'success' | 'error' | 'default';

/** 趋势时间范围（Segmented 选项，L2 §5.2）。 */
export type TrendRange = '7d' | '30d';

/** 统计卡指标 key（与图标/语义色映射一一对应）。 */
export type StatKey = 'users' | 'products' | 'requests' | 'errors';

/** 活动事件状态点语义色（文字始终在，颜色仅作辅助）。 */
export type ActivityTone = 'success' | 'info' | 'default';

/** 统计卡趋势徽标（方向 + 百分比 + 语义色）。 */
export interface StatTrend {
  direction: 'up' | 'down';
  percent: string;
  tone: StatTone;
}

/** 单张统计卡（label/value 由服务端给定，页面只负责图标与语义色映射）。 */
export interface DashboardStat {
  key: StatKey;
  label: string;
  /** 展示值（已格式化：12,538 / 1.2M）。 */
  value: string;
  trend: StatTrend;
}

/** 单个趋势点（日期 + 两项指标）。 */
export interface TrendPoint {
  /** YYYY-MM-DD。 */
  date: string;
  /** 访问量。 */
  visits: number;
  /** 独立访客。 */
  uv: number;
}

/** 趋势序列（按 range 一次返回完整区间）。 */
export interface TrendSeries {
  range: TrendRange;
  points: TrendPoint[];
}

/** 最近活动条目。 */
export interface ActivityItem {
  id: string;
  actor: string;
  action: string;
  /** 相对时间文案（如「2 分钟前」）。 */
  time: string;
  tone: ActivityTone;
}

/** 统计卡：GET /api/dashboard/stats。 */
export function getDashboardStats(config?: ApiRequestConfig): Promise<DashboardStat[]> {
  return get<DashboardStat[]>('/api/dashboard/stats', config);
}

/** 趋势：GET /api/dashboard/trend?range=7d|30d。 */
export function getDashboardTrend(
  range: TrendRange,
  config?: ApiRequestConfig,
): Promise<TrendSeries> {
  return get<TrendSeries>('/api/dashboard/trend', { ...config, params: { range } });
}

/** 最近活动：GET /api/dashboard/activities。 */
export function getDashboardActivities(config?: ApiRequestConfig): Promise<ActivityItem[]> {
  return get<ActivityItem[]>('/api/dashboard/activities', config);
}
