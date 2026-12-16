import { memo } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { STATUS_TONE_VARS } from '@/components/StatusTag/statusTone';
import type { StatusTone } from '@/components/StatusTag/StatusTag';
import TrendBadge from '@/components/TrendBadge/TrendBadge';
import type { TrendDirection, TrendTone } from '@/components/TrendBadge/TrendBadge';
import styles from './StatCard.module.less';

interface StatCardProps {
  /** 指标名（如「用户数」）。 */
  label: string;
  /** 数值文案（30/600 tabular-nums，如「12,538」）。 */
  value: string;
  /** 40×40 语义图标块内容（装饰性，卡片文字已提供可读信息）。 */
  icon: ReactNode;
  /** 图标语义色，复用 StatusTag 的语义映射（spec §2.2）。 */
  tone: StatusTone;
  /** 趋势徽标；无趋势的指标可省略。 */
  trend?: {
    direction: TrendDirection;
    percent: string;
    tone: TrendTone;
  };
}

/**
 * 统计卡（spec §5.2）：40×40 语义图标块 + 三行文字（指标名 / 数值 / 趋势）。
 * 内边距 16、圆角 8、--shadow-sm + 1px 边框；卡片默认不可点。
 * 趋势涨跌颜色由页面按指标语义传入（组件不感知业务）。
 *
 * T22（BETE-31 AC-2）：纯展示、props 全为值/稳定引用 → memo 化。
 * 实测（docs/performance-report.md T22）：父级 5 次无关更新下
 * 4 张卡 render 24 → 4（仅挂载）。命名导出保留未 memo 实现供
 * 渲染计数对照测试（tests/integration/renderOptimization.test.mjs）。
 */
export function StatCard({ label, value, icon, tone, trend }: StatCardProps) {
  const { color, backgroundColor } = STATUS_TONE_VARS[tone];
  const iconStyle: CSSProperties = { color, backgroundColor };

  return (
    <div className={styles.statCard}>
      <span className={styles.iconBlock} style={iconStyle} aria-hidden="true">
        {icon}
      </span>
      <div className={styles.body}>
        <span className={styles.label}>{label}</span>
        <span className={styles.value}>{value}</span>
        {trend && (
          <TrendBadge direction={trend.direction} percent={trend.percent} tone={trend.tone} />
        )}
      </div>
    </div>
  );
}

export default memo(StatCard);
