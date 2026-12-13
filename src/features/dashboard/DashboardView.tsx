import type { ReactNode } from 'react';
import { Button } from 'antd';
import {
  ShoppingOutlined,
  ThunderboltOutlined,
  UserOutlined,
  WarningOutlined,
} from '@ant-design/icons';
import PageHeader from '@/components/PageHeader/PageHeader';
import StatCard from '@/components/StatCard/StatCard';
import type { StatusTone } from '@/components/StatusTag/StatusTag';
import DashboardSkeleton from './DashboardSkeleton';
import RecentActivityCard from './RecentActivityCard';
import TrendChartCard from './TrendChartCard';
import { DEMO_STATS } from './placeholderData';
import type { ActivityItem, StatKey, TrendRange, TrendState } from './placeholderData';
import styles from './DashboardView.module.less';

/** 统计卡图标（装饰性，语义由指标名与数值承载）。 */
const STAT_ICONS: Record<StatKey, ReactNode> = {
  users: <UserOutlined />,
  products: <ShoppingOutlined />,
  requests: <ThunderboltOutlined />,
  errors: <WarningOutlined />,
};

/** 图标语义色块：中性指标用 info，商品用 success，错误用 error（spec §5.2）。 */
const STAT_TONES: Record<StatKey, StatusTone> = {
  users: 'info',
  products: 'success',
  requests: 'info',
  errors: 'error',
};

interface DashboardViewProps {
  status: 'loading' | 'ready';
  refreshing: boolean;
  updatedAt: string;
  /** 刷新结果播报文案（aria-live="polite"，spec §6）。 */
  announcement: string;
  range: TrendRange;
  chartLoading: boolean;
  trendState: TrendState;
  activityItems: readonly ActivityItem[];
  activityExpanded: boolean;
  onToggleActivity: () => void;
  onRefresh: () => void;
  onRangeChange: (range: TrendRange) => void;
  onRetryTrend: () => void;
}

/**
 * Dashboard 展示层（线框 UI-04）：PageHeader（刷新主操作）→ 骨架或
 * 「4 统计卡 + 趋势/活动双栏 + 底部更新时间与演示数据标记」。
 * 状态分支全部可被 SSR 测试直接渲染；容器逻辑见 DashboardPage。
 */
function DashboardView({
  status,
  refreshing,
  updatedAt,
  announcement,
  range,
  chartLoading,
  trendState,
  activityItems,
  activityExpanded,
  onToggleActivity,
  onRefresh,
  onRangeChange,
  onRetryTrend,
}: DashboardViewProps) {
  return (
    <>
      <PageHeader
        title="Dashboard"
        description="查看平台核心指标的概况页"
        actions={
          <Button type="primary" loading={refreshing} onClick={onRefresh}>
            刷新数据
          </Button>
        }
      />
      <p className={styles.srOnly} aria-live="polite">
        {announcement}
      </p>

      {status === 'loading' ? (
        <DashboardSkeleton />
      ) : (
        <div className={styles.body}>
          <div className={styles.statGrid}>
            {DEMO_STATS.map((stat) => (
              <StatCard
                key={stat.key}
                label={stat.label}
                value={stat.value}
                icon={STAT_ICONS[stat.key]}
                tone={STAT_TONES[stat.key]}
                trend={stat.trend}
              />
            ))}
          </div>

          <div className={styles.panels}>
            <TrendChartCard
              range={range}
              chartLoading={chartLoading}
              state={trendState}
              onRangeChange={onRangeChange}
              onRetry={onRetryTrend}
            />
            <RecentActivityCard
              items={activityItems}
              expanded={activityExpanded}
              onToggle={onToggleActivity}
            />
          </div>

          <div className={styles.footer}>
            <span>更新于 {updatedAt}</span>
            <span className={styles.demoBadge} title="页面级演示数据，未接入接口">
              演示数据
            </span>
          </div>
        </div>
      )}
    </>
  );
}

export default DashboardView;
