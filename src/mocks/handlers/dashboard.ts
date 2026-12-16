/**
 * Dashboard MSW 端点（T17）：stats / trend / activities 三类只读读取。
 *  - 只读域：无内存写状态，种子即响应（每次调用返回副本，防引用外泄）；
 *  - range 非法值回落 7d（与 products handler 的枚举收窄同一惯例）；
 *  - 信封结构与 api/types.ts、api/parse.ts 约定一致。
 */
import { http, HttpResponse } from 'msw';
import type { ActivityItem, DashboardStat, TrendRange, TrendSeries } from '../../api/dashboard';
import type { ApiEnvelope } from '../../api/types';
import { buildTrendSeed, dashboardActivitiesSeed, dashboardStatsSeed } from '../data/dashboard';

export const DASHBOARD_STATS_PATH = '/api/dashboard/stats';
export const DASHBOARD_TREND_PATH = '/api/dashboard/trend';
export const DASHBOARD_ACTIVITIES_PATH = '/api/dashboard/activities';

const RANGE_VALUES = new Set<string>(['7d', '30d']);

/** 组装 dashboard handlers（工厂：与 products/health 同一组装惯例）。 */
export function createDashboardHandler() {
  return [
    http.get(`*${DASHBOARD_STATS_PATH}`, () =>
      HttpResponse.json<ApiEnvelope<DashboardStat[]>>({
        code: 'OK',
        data: dashboardStatsSeed.map((stat) => ({ ...stat, trend: { ...stat.trend } })),
      }),
    ),

    http.get(`*${DASHBOARD_TREND_PATH}`, ({ request }) => {
      const raw = new URL(request.url).searchParams.get('range');
      const range: TrendRange = raw !== null && RANGE_VALUES.has(raw) ? (raw as TrendRange) : '7d';
      const series: TrendSeries = { range, points: buildTrendSeed(range) };
      return HttpResponse.json<ApiEnvelope<TrendSeries>>({ code: 'OK', data: series });
    }),

    http.get(`*${DASHBOARD_ACTIVITIES_PATH}`, () =>
      HttpResponse.json<ApiEnvelope<ActivityItem[]>>({
        code: 'OK',
        data: dashboardActivitiesSeed.map((item) => ({ ...item })),
      }),
    ),
  ];
}
