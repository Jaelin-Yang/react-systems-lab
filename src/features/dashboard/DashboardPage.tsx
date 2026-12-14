import { useCallback, useEffect, useRef, useState } from 'react';
import { message } from 'antd';
import DashboardView from './DashboardView';
import { DEMO_ACTIVITIES, DEMO_STATES } from './placeholderData';
import type { ActivityItem, TrendRange, TrendState } from './placeholderData';

/** 时间戳格式：YYYY-MM-DD HH:mm:ss。 */
function formatTimestamp(date: Date): string {
  const pad = (n: number): string => String(n).padStart(2, '0');
  return (
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ` +
    `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`
  );
}

/** 首屏骨架时长（演示首拉；spec §5.3：>300ms 才上 Loading）。 */
const INITIAL_LOAD_MS = 400;
/** 刷新局部加载时长（演示）。 */
const REFRESH_MS = 500;
/** 图表区局部加载时长（范围切换/重试，演示）。 */
const CHART_LOAD_MS = 400;

/**
 * Dashboard 页面容器（UI-04）：
 * 首屏骨架 → 就绪；刷新仅局部 loading + message + aria-live 播报；
 * 7/30 天切换与错误重试只作用于图表区，不动统计卡与活动列表
 * （PROJECT_PLAN 12.5：图表失败不得影响统计卡和活动列表）。
 * 数据来自页面级演示数据 placeholderData.ts（非 mock 文件，AC-6）。
 */
function DashboardPage() {
  const [status, setStatus] = useState<'loading' | 'ready'>('loading');
  const [refreshing, setRefreshing] = useState(false);
  const [updatedAt, setUpdatedAt] = useState(() => formatTimestamp(new Date()));
  const [announcement, setAnnouncement] = useState('');
  const [range, setRange] = useState<TrendRange>('7d');
  const [chartLoading, setChartLoading] = useState(false);
  const [trendState, setTrendState] = useState<TrendState>(DEMO_STATES.trend);
  const [activityExpanded, setActivityExpanded] = useState(false);

  // 局部 loading 定时器句柄：重入时先清旧定时器，卸载时统一清理（防 setState on unmounted）。
  const refreshTimerRef = useRef<number | null>(null);
  const chartTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => setStatus('ready'), INITIAL_LOAD_MS);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    return () => {
      if (refreshTimerRef.current !== null) window.clearTimeout(refreshTimerRef.current);
      if (chartTimerRef.current !== null) window.clearTimeout(chartTimerRef.current);
    };
  }, []);

  const handleRefresh = useCallback(() => {
    if (refreshTimerRef.current !== null) window.clearTimeout(refreshTimerRef.current);
    setRefreshing(true);
    refreshTimerRef.current = window.setTimeout(() => {
      refreshTimerRef.current = null;
      const now = formatTimestamp(new Date());
      setRefreshing(false);
      setUpdatedAt(now);
      // 播报携带变化的时间戳，避免 aria-live 内容恒定时读屏不重播。
      setAnnouncement(`数据已刷新 ${now}`);
      message.success('数据已刷新');
    }, REFRESH_MS);
  }, []);

  const handleRangeChange = useCallback(
    (next: TrendRange) => {
      // 图表加载中忽略新的范围切换：防止叠加定时器提前关掉 loading。
      if (chartLoading) return;
      setRange(next);
      setChartLoading(true);
      if (chartTimerRef.current !== null) window.clearTimeout(chartTimerRef.current);
      chartTimerRef.current = window.setTimeout(() => {
        chartTimerRef.current = null;
        setChartLoading(false);
      }, CHART_LOAD_MS);
    },
    [chartLoading],
  );

  const handleRetryTrend = useCallback(() => {
    if (chartTimerRef.current !== null) window.clearTimeout(chartTimerRef.current);
    setChartLoading(true);
    chartTimerRef.current = window.setTimeout(() => {
      chartTimerRef.current = null;
      setChartLoading(false);
      setTrendState('ready');
    }, CHART_LOAD_MS);
  }, []);

  const activityItems: readonly ActivityItem[] =
    DEMO_STATES.activity === 'empty' ? [] : DEMO_ACTIVITIES;

  return (
    <DashboardView
      status={status}
      refreshing={refreshing}
      updatedAt={updatedAt}
      announcement={announcement}
      range={range}
      chartLoading={chartLoading}
      trendState={trendState}
      activityItems={activityItems}
      activityExpanded={activityExpanded}
      onToggleActivity={() => setActivityExpanded((prev) => !prev)}
      onRefresh={handleRefresh}
      onRangeChange={handleRangeChange}
      onRetryTrend={handleRetryTrend}
    />
  );
}

export default DashboardPage;
