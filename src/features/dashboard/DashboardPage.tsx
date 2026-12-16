import { useCallback, useState } from 'react';
import { message } from 'antd';
import type { TrendRange } from '@/api/dashboard';
import {
  useDashboardActivitiesQuery,
  useDashboardRefresh,
  useDashboardStatsQuery,
  useDashboardTrendQuery,
} from './hooks/queries';
import DashboardView from './DashboardView';
import type { TrendState } from './TrendChartCard';

/** 时间戳格式：YYYY-MM-DD HH:mm:ss。 */
function formatTimestamp(date: Date): string {
  const pad = (n: number): string => String(n).padStart(2, '0');
  return (
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ` +
    `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`
  );
}

/**
 * Dashboard 页面容器（UI-04 / T17 / AC-1）：
 * 统计/趋势/活动三类数据全部走 React Query（MSW HTTP），页面零演示数据；
 * 刷新 = invalidate dashboard 域 + message + aria-live 播报；
 * 7/30 天切换与错误重试只作用于图表区（range 进 trend Query Key），
 * 不动统计卡与活动列表（PROJECT_PLAN 12.5）。
 * 服务端数据只进 Query 缓存，不进 Zustand（规则 13）。
 */
function DashboardPage() {
  const [refreshing, setRefreshing] = useState(false);
  const [announcement, setAnnouncement] = useState('');
  // 更新时间：挂载时一次性取值（useState 初始化器），刷新成功后再更新
  // —— 与迁移前演示行为一致，且 render 期不调用 impure 函数（react-hooks/purity）。
  const [updatedAt, setUpdatedAt] = useState(() => formatTimestamp(new Date()));
  const [range, setRange] = useState<TrendRange>('7d');
  const [activityExpanded, setActivityExpanded] = useState(false);

  const statsQuery = useDashboardStatsQuery();
  const trendQuery = useDashboardTrendQuery(range);
  const activitiesQuery = useDashboardActivitiesQuery();
  const invalidateAll = useDashboardRefresh();
  // refetch 稳定引用解构（BETE-29 AC-4）：useCallback 依赖不再挂整查询对象。
  const { refetch: refetchStats } = statsQuery;
  const { refetch: refetchTrend } = trendQuery;
  const { refetch: refetchActivities } = activitiesQuery;

  // 首屏骨架：统计/活动任一未定稿即 loading；图表区单独局部 loading
  const status: 'loading' | 'ready' =
    statsQuery.isPending || activitiesQuery.isPending ? 'loading' : 'ready';
  const chartLoading = trendQuery.isFetching;
  const trendPoints = trendQuery.data?.points ?? [];
  const trendState: TrendState = trendQuery.isError
    ? 'error'
    : trendQuery.data !== undefined && trendPoints.length === 0
      ? 'empty'
      : 'ready';
  const trendErrorDetail =
    trendQuery.error instanceof Error
      ? `GET /api/dashboard/trend → ${trendQuery.error.message}`
      : 'GET /api/dashboard/trend → 请求失败';

  // BETE-29 AC-2：stats/activities 失败不再静默渲染空态 —— 派生页面级错误详情
  //（与 trendErrorDetail 同格式），下传 view 整体替换为 ErrorState（含重试）。
  const overviewErrorParts: string[] = [];
  if (statsQuery.isError) {
    overviewErrorParts.push(
      statsQuery.error instanceof Error
        ? `GET /api/dashboard/stats → ${statsQuery.error.message}`
        : 'GET /api/dashboard/stats → 请求失败',
    );
  }
  if (activitiesQuery.isError) {
    overviewErrorParts.push(
      activitiesQuery.error instanceof Error
        ? `GET /api/dashboard/activities → ${activitiesQuery.error.message}`
        : 'GET /api/dashboard/activities → 请求失败',
    );
  }
  const overviewError = overviewErrorParts.length > 0 ? overviewErrorParts.join('；') : null;

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await invalidateAll();
      const now = formatTimestamp(new Date());
      setUpdatedAt(now);
      // 播报携带变化的时间戳，避免 aria-live 内容恒定时读屏不重播。
      setAnnouncement(`数据已刷新 ${now}`);
      message.success('数据已刷新');
    } finally {
      setRefreshing(false);
    }
  }, [invalidateAll]);

  const handleRangeChange = useCallback((next: TrendRange) => {
    setRange(next);
  }, []);

  // T22：稳定引用是 memo(RecentActivityCard) 的前提 —— 内联箭头每次渲染
  // 都是新函数，会击穿 memo（成对实测见 docs/performance-report.md T22）。
  const handleToggleActivity = useCallback(() => {
    setActivityExpanded((prev) => !prev);
  }, []);

  // 仅重拉图表区（线框「重试仅重拉图表」）；empty 态重新加载同此路径。
  // 依赖用解构出的稳定 refetch（BETE-29 AC-4），不再依赖每渲染新建的查询对象。
  const handleRetryTrend = useCallback(() => {
    void refetchTrend();
  }, [refetchTrend]);

  // 页面级错误态重试（BETE-29 AC-2）：stats 与活动一并重拉。
  const handleRetryOverview = useCallback(() => {
    void refetchStats();
    void refetchActivities();
  }, [refetchStats, refetchActivities]);

  return (
    <DashboardView
      status={status}
      refreshing={refreshing}
      updatedAt={updatedAt}
      announcement={announcement}
      stats={statsQuery.data ?? []}
      range={range}
      chartLoading={chartLoading}
      trendState={trendState}
      trendPoints={trendPoints}
      trendErrorDetail={trendErrorDetail}
      overviewError={overviewError}
      activityItems={activitiesQuery.data ?? []}
      activityExpanded={activityExpanded}
      onToggleActivity={handleToggleActivity}
      onRefresh={handleRefresh}
      onRangeChange={handleRangeChange}
      onRetryTrend={handleRetryTrend}
      onRetryOverview={handleRetryOverview}
    />
  );
}

export default DashboardPage;
