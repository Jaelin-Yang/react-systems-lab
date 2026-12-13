import type { ReactNode } from 'react';
import { Button, Segmented } from 'antd';
import EmptyState from '@/components/EmptyState/EmptyState';
import ErrorState from '@/components/ErrorState/ErrorState';
import PageLoading from '@/components/PageLoading/PageLoading';
import type { TrendRange, TrendState } from './placeholderData';
import styles from './TrendChartCard.module.less';

interface TrendChartCardProps {
  range: TrendRange;
  /** 范围切换/重试时的图表区局部加载（spec §5.3：不动统计卡）。 */
  chartLoading: boolean;
  state: TrendState;
  onRangeChange: (range: TrendRange) => void;
  /** 错误态重试：仅重拉图表区（线框「重试仅重拉图表」）。 */
  onRetry: () => void;
}

/**
 * 趋势图卡（线框 UI-04 / spec §5.2 图表规范）：
 * 标题 + 7/30 天 Segmented + 图例 + 固定高度图表容器。
 * UI-04 范围：容器按断点预留 320/280/240px 并承载各状态；
 * 图表库与真实数据由 T17 接入后懒加载挂载于此容器。
 */
function TrendChartCard({
  range,
  chartLoading,
  state,
  onRangeChange,
  onRetry,
}: TrendChartCardProps) {
  let chartContent: ReactNode;
  if (chartLoading) {
    chartContent = <PageLoading variant="inline" label="趋势加载中" />;
  } else if (state === 'error') {
    chartContent = (
      <ErrorState
        title="趋势数据加载失败"
        description="统计卡与最近活动不受影响，可仅重试趋势图。"
        detail="GET /api/dashboard/trend → 500（演示错误）"
        onRetry={onRetry}
      />
    );
  } else if (state === 'empty') {
    chartContent = (
      <EmptyState
        title="暂无趋势数据"
        reason="所选时间范围内没有访问记录，可切换时间范围或稍后刷新。"
        action={<Button onClick={onRetry}>重新加载</Button>}
      />
    );
  } else {
    chartContent = (
      <p className={styles.placeholder}>
        趋势图表占位：容器高度已按断点预留（320/280/240），待图表库接入后展示折线与坐标轴
      </p>
    );
  }

  return (
    <section className={styles.panel}>
      <div className={styles.head}>
        <h2 className={styles.title}>访问趋势</h2>
        <Segmented
          value={range}
          options={[
            { label: '7天', value: '7d' },
            { label: '30天', value: '30d' },
          ]}
          onChange={(value) => onRangeChange(value as TrendRange)}
          aria-label="趋势时间范围"
        />
      </div>

      {state === 'ready' && (
        <div className={styles.legend}>
          <span className={styles.legendItem}>
            <span className={`${styles.swatch} ${styles.swatchMain}`} aria-hidden="true" />
            访问量
          </span>
          <span className={styles.legendItem}>
            <span className={`${styles.swatch} ${styles.swatchSecondary}`} aria-hidden="true" />
            独立访客
          </span>
        </div>
      )}

      <div className={styles.chartArea}>{chartContent}</div>
    </section>
  );
}

export default TrendChartCard;
