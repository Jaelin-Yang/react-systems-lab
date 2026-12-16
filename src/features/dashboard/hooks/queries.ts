/**
 * Dashboard 域 Query hooks（T17 / AC-1）：
 *  - 统计 / 趋势 / 活动三类读取全部走 useQuery，页面零本地演示数据；
 *  - queryFn 透传 react-query 下发的 signal（卸载/换 Key 时在途请求中止）；
 *  - 缓存编排：整页刷新 invalidate dashboardKeys.all；range 只进 trend Key。
 */
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';
import { dashboardKeys } from '@/api/queryKeys';
import {
  getDashboardActivities,
  getDashboardStats,
  getDashboardTrend,
  type TrendRange,
} from '@/api/dashboard';

/** 统计卡查询。 */
export function useDashboardStatsQuery() {
  return useQuery({
    queryKey: dashboardKeys.stats(),
    queryFn: ({ signal }) => getDashboardStats({ signal }),
  });
}

/** 趋势查询：range 进 Key，7/30 天切换即换缓存条目（只重拉图表区）。 */
export function useDashboardTrendQuery(range: TrendRange) {
  return useQuery({
    queryKey: dashboardKeys.trend(range),
    queryFn: ({ signal }) => getDashboardTrend(range, { signal }),
  });
}

/** 最近活动查询。 */
export function useDashboardActivitiesQuery() {
  return useQuery({
    queryKey: dashboardKeys.activities(),
    queryFn: ({ signal }) => getDashboardActivities({ signal }),
  });
}

/**
 * 整页刷新：失效 dashboard 域全部缓存（stats/trend/activities 重拉）。
 * 返回回调与进行中标记，供页面「刷新数据」按钮编排 loading 与播报。
 */
export function useDashboardRefresh() {
  const queryClient = useQueryClient();
  const refresh = useCallback(
    () => queryClient.invalidateQueries({ queryKey: dashboardKeys.all }),
    [queryClient],
  );
  return refresh;
}
