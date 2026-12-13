import styles from './TrendBadge.module.less';

/** 趋势方向（spec §5.2：▲/▼ 必现，不以颜色作唯一提示）。 */
export type TrendDirection = 'up' | 'down';

/** 趋势语义色：由父级按指标定义（spec §5.2），组件不感知业务指标。 */
export type TrendTone = 'success' | 'error' | 'default';

interface TrendBadgeProps {
  direction: TrendDirection;
  /** 涨跌百分比文案（含 %），如「12.5%」；方向符号由组件补齐。 */
  percent: string;
  /** 语义色 token（--color-success / --color-error / --color-default）。 */
  tone: TrendTone;
}

/**
 * 趋势徽标（spec §5.2）：色 + ▲/▼ + 数值三重提示（spec §6 非颜色提示）。
 * 字形为装饰（aria-hidden），方向另以 sr-only 文案播报给读屏。
 */
function TrendBadge({ direction, percent, tone }: TrendBadgeProps) {
  const glyph = direction === 'up' ? '▲' : '▼';
  const directionLabel = direction === 'up' ? '上升' : '下降';
  return (
    <span className={`${styles.trendBadge} ${styles[tone]}`}>
      <span aria-hidden="true">{glyph}</span>
      <span className={styles.srOnly}>{directionLabel}</span>
      <span>{percent}</span>
    </span>
  );
}

export default TrendBadge;
