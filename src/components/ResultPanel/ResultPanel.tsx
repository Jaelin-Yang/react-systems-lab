import type { ReactNode } from 'react';
import StatusTag from '@/components/StatusTag/StatusTag';
import type { StatusTone } from '@/components/StatusTag/StatusTag';
import styles from './ResultPanel.module.less';

/** 指标卡数据（标签 + 数值；spec 线框 UI-07：24/600 tabular 数字）。 */
export interface ResultMetric {
  /** 指标名（如「总耗时」）。 */
  label: string;
  /** 数值文案（如「842ms」「92%」）。 */
  value: string;
}

interface ResultPanelProps {
  /** 结果区标题（默认「实验结果」）。 */
  title?: string;
  /** 状态徽标（未运行/运行中/…，文字必现，不以颜色为唯一提示）。 */
  status?: { label: string; tone: StatusTone };
  /** 指标行；空数组不渲染指标区。 */
  metrics?: readonly ResultMetric[];
  /** 结果可视化（时间线 / 图片栅格等）。 */
  children?: ReactNode;
  /** 无指标且无 children 时的占位文案（深色面板友好）。 */
  emptyText?: string;
}

/**
 * 深色实验结果面板（spec §5.2 ResultPanel）：状态徽标 + 指标行
 * （桌面 4 列、窄屏 2×2）+ 可视化插槽；--panel-bg 底、圆角 8、内边距 16。
 */
function ResultPanel({
  title = '实验结果',
  status,
  metrics,
  children,
  emptyText,
}: ResultPanelProps) {
  const hasMetrics = metrics !== undefined && metrics.length > 0;

  return (
    <section className={styles.resultPanel} aria-label={title}>
      <div className={styles.header}>
        <h2 className={styles.title}>{title}</h2>
        {status && <StatusTag tone={status.tone}>{status.label}</StatusTag>}
      </div>
      {hasMetrics && (
        <dl className={styles.metrics}>
          {metrics.map((metric) => (
            <div className={styles.metric} key={metric.label}>
              <dt className={styles.metricLabel}>{metric.label}</dt>
              <dd className={styles.metricValue}>{metric.value}</dd>
            </div>
          ))}
        </dl>
      )}
      <div className={styles.content}>
        {children ??
          (hasMetrics ? null : emptyText ? <p className={styles.empty}>{emptyText}</p> : null)}
      </div>
    </section>
  );
}

export default ResultPanel;
