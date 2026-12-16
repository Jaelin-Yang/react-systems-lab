import {
  Component,
  useCallback,
  useEffect,
  useState,
  type ComponentType,
  type ReactNode,
} from 'react';
import { Button, Segmented } from 'antd';
import EmptyState from '@/components/EmptyState/EmptyState';
import ErrorState from '@/components/ErrorState/ErrorState';
import PageLoading from '@/components/PageLoading/PageLoading';
import type { TrendPoint, TrendRange } from '@/api/dashboard';
import styles from './TrendChartCard.module.less';

/** 趋势图区块状态：就绪 / 空数据 / 接口错误（spec §5.3 Empty/Error）。 */
export type TrendState = 'ready' | 'empty' | 'error';

interface TrendChartCardProps {
  range: TrendRange;
  /** 范围切换/重试时的图表区局部加载（spec §5.3：不动统计卡）。 */
  chartLoading: boolean;
  state: TrendState;
  /** ready 态趋势点（Query 数据；range 切换即换数组）。 */
  points: readonly TrendPoint[];
  /** 错误态详情（真实失败原因，格式化在页面完成）。 */
  errorDetail: string;
  onRangeChange: (range: TrendRange) => void;
  /** 错误态重试：仅重拉图表区（线框「重试仅重拉图表」）。 */
  onRetry: () => void;
}

type TrendChartComponent = ComponentType<{ points: readonly TrendPoint[] }>;

/**
 * 图表挂载槽（懒加载，AC-2）：挂载时动态 `import('./TrendChart')`
 * 形成独立 chunk（Ruling 1：echarts 直用、不走 echarts-for-react）；
 * 加载失败在渲染期抛出，交由卡片内局部 ErrorBoundary 兜底；
 * 未就绪显示 inline Loading（SSR 停在此态，effect 不执行）。
 * 组件定义在模块作用域（不得在 render 期创建组件）。
 */
function ChartSlot({ points }: { points: readonly TrendPoint[] }) {
  const [Chart, setChart] = useState<TrendChartComponent | null>(null);
  const [fatal, setFatal] = useState<unknown>(null);

  useEffect(() => {
    let cancelled = false;
    // updater 形式写入：setState(fn) 会调用 fn 并以返回值为新状态
    import('./TrendChart')
      .then((mod) => {
        if (!cancelled) setChart(() => mod.default);
      })
      .catch((error: unknown) => {
        if (!cancelled) setFatal(error);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (fatal !== null) throw fatal;
  if (Chart === null) return <PageLoading variant="inline" label="图表加载中" />;
  return <Chart points={points} />;
}

interface ChartErrorBoundaryProps {
  children: ReactNode;
  /** 重试：由父级重建挂载槽（key 变化 → 整体重挂载 → 重新尝试加载）。 */
  onRetry: () => void;
}
interface ChartErrorBoundaryState {
  error: Error | null;
}

/**
 * 图表局部错误边界（AC-2）：图表 chunk 加载或渲染失败只替换图表区，
 * 统计卡与最近活动不受影响。白盒驱动方式同 PageErrorBoundary
 * （SSR 无 ErrorBoundary，getDerivedStateFromError + render 直测）。
 */
export class ChartErrorBoundary extends Component<
  ChartErrorBoundaryProps,
  ChartErrorBoundaryState
> {
  state: ChartErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): ChartErrorBoundaryState {
    return { error };
  }

  private handleRetry = (): void => {
    this.props.onRetry();
  };

  render(): ReactNode {
    if (this.state.error === null) return this.props.children;
    return (
      <ErrorState
        title="趋势图表加载失败"
        description="统计卡与最近活动不受影响，可仅重试图表。"
        detail={this.state.error.message}
        onRetry={this.handleRetry}
      />
    );
  }
}

/**
 * 趋势图卡（线框 UI-04 / spec §5.2 图表规范）：
 * 标题 + 7/30 天 Segmented + 图例 + 固定高度图表容器。
 * 就绪态经 ChartSlot 懒加载 TrendChart；接口级失败走 state === 'error' 分支。
 */
function TrendChartCard({
  range,
  chartLoading,
  state,
  points,
  errorDetail,
  onRangeChange,
  onRetry,
}: TrendChartCardProps) {
  // 图表重试序号：变化即重挂载错误边界与挂载槽（重新尝试加载 chunk）
  const [chartAttempt, setChartAttempt] = useState(0);

  const handleChartRetry = useCallback(() => {
    setChartAttempt((attempt) => attempt + 1);
    onRetry();
  }, [onRetry]);

  let chartContent: ReactNode;
  if (chartLoading) {
    chartContent = <PageLoading variant="inline" label="趋势加载中" />;
  } else if (state === 'error') {
    chartContent = (
      <ErrorState
        title="趋势数据加载失败"
        description="统计卡与最近活动不受影响，可仅重试趋势图。"
        detail={errorDetail}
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
      <ChartErrorBoundary key={chartAttempt} onRetry={handleChartRetry}>
        <ChartSlot points={points} />
      </ChartErrorBoundary>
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
