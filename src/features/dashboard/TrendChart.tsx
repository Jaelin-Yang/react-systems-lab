/**
 * 访问趋势折线图（T17 / AC-2；L2 §5.2 图表规范）。
 *
 * 裁定 1：echarts 直用 —— `echarts/core` 按需注册，模块内动态 `import`
 * 形成独立 chunk（懒加载可观察），不用 `echarts-for-react`。
 * 本组件由 TrendChartCard 以 React.lazy 挂载；加载或渲染失败时渲染期抛出，
 * 由卡片内局部 ErrorBoundary 兜底，统计卡与最近活动不受影响。
 */
import { useEffect, useRef, useState } from 'react';
import type { ECharts, EChartsCoreOption } from 'echarts/core';
import type { TrendPoint } from '@/api/dashboard';
import styles from './TrendChart.module.less';

/**
 * 图表色值（L2 §5.2）：canvas 不解析 CSS 变量，按规范色值直写；
 * 与 TrendChartCard.module.less 图例色条同源（--blue-600 = #2563EB）。
 */
const COLORS = {
  /** 主系列实线。 */
  main: '#2563EB',
  /** 主系列浅填充起（blue-50 色调）止（透明）。 */
  mainFillStart: 'rgba(37, 99, 235, 0.16)',
  mainFillEnd: 'rgba(37, 99, 235, 0)',
  /** 次系列。 */
  secondary: '#93C5FD',
  /** 网格线 / 轴线。 */
  grid: '#E5E7EB',
  /** 轴标签。 */
  axisLabel: '#6B7280',
  /** Tooltip 文字。 */
  tooltipText: '#111827',
  /** Tooltip 白底。 */
  tooltipBg: '#FFFFFF',
} as const;

/** Y 轴大数 k 缩写（L2 §5.2）。 */
function formatYAxis(value: string): string {
  const numeric = Number(value);
  return Number.isFinite(numeric) && Math.abs(numeric) >= 1000
    ? `${Math.round(numeric / 1000)}k`
    : value;
}

/** Tooltip 数值千分位（与统计卡展示口径一致）。 */
function formatTooltipValue(value: unknown): string {
  return typeof value === 'number' ? value.toLocaleString('zh-CN') : String(value ?? '');
}

/** 按 L2 §5.2 组装 option：主/次系列、网格、tooltip、轴标签、k 缩写。 */
function buildOption(points: readonly TrendPoint[]): EChartsCoreOption {
  return {
    grid: { left: 8, right: 16, top: 16, bottom: 4, containLabel: true },
    xAxis: {
      type: 'category',
      boundaryGap: false,
      data: points.map((point) => point.date.slice(5)),
      axisLine: { lineStyle: { color: COLORS.grid } },
      axisTick: { show: false },
      axisLabel: { color: COLORS.axisLabel, fontSize: 12 },
    },
    yAxis: {
      type: 'value',
      axisLabel: { color: COLORS.axisLabel, fontSize: 12, formatter: formatYAxis },
      splitLine: { lineStyle: { color: COLORS.grid } },
    },
    tooltip: {
      trigger: 'axis',
      backgroundColor: COLORS.tooltipBg,
      borderColor: COLORS.grid,
      textStyle: { color: COLORS.tooltipText, fontSize: 12 },
      // --shadow-md（tokens.css）：canvas 内无法引用 CSS 变量，按 token 值直写
      extraCssText: 'box-shadow: 0 4px 16px -2px rgba(15, 23, 42, 0.1);',
      valueFormatter: formatTooltipValue,
    },
    // 图例由 TrendChartCard 在图上方右对齐渲染（HTML，12px，spec §5.2）
    legend: { show: false },
    series: [
      {
        name: '访问量',
        type: 'line',
        data: points.map((point) => point.visits),
        showSymbol: false,
        lineStyle: { color: COLORS.main, width: 2 },
        itemStyle: { color: COLORS.main },
        areaStyle: {
          color: {
            type: 'linear',
            x: 0,
            y: 0,
            x2: 0,
            y2: 1,
            colorStops: [
              { offset: 0, color: COLORS.mainFillStart },
              { offset: 1, color: COLORS.mainFillEnd },
            ],
          },
        },
      },
      {
        name: '独立访客',
        type: 'line',
        data: points.map((point) => point.uv),
        showSymbol: false,
        lineStyle: { color: COLORS.secondary, width: 2 },
        itemStyle: { color: COLORS.secondary },
      },
    ],
  };
}

interface TrendChartProps {
  /** 当前 range 的完整趋势点（卡片仅在非空就绪态挂载本组件）。 */
  points: readonly TrendPoint[];
}

/**
 * ECharts 画布组件：动态 import echarts 模块 → 按需注册 → 挂载并随
 * 容器尺寸变化重绘；卸载时销毁实例与观察器。
 */
function TrendChart({ points }: TrendChartProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  // 模块加载/初始化失败：渲染期抛出交由局部 ErrorBoundary 兜底
  const [fatal, setFatal] = useState<unknown>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (container === null || points.length === 0) return;

    let disposed = false;
    let chart: ECharts | null = null;
    let observer: ResizeObserver | null = null;

    void (async () => {
      try {
        const [core, charts, components, renderers] = await Promise.all([
          import('echarts/core'),
          import('echarts/charts'),
          import('echarts/components'),
          import('echarts/renderers'),
        ]);
        core.use([
          charts.LineChart,
          components.GridComponent,
          components.TooltipComponent,
          components.LegendComponent,
          renderers.CanvasRenderer,
        ]);
        if (disposed) return;
        chart = core.init(container);
        chart.setOption(buildOption(points));
        // 图表容器高度随断点变化（320/280/240）：尺寸变化即重绘
        observer = new ResizeObserver(() => chart?.resize());
        observer.observe(container);
      } catch (error) {
        if (!disposed) setFatal(error);
      }
    })();

    return () => {
      disposed = true;
      observer?.disconnect();
      chart?.dispose();
      chart = null;
    };
  }, [points]);

  if (fatal !== null) throw fatal;

  return (
    <div
      ref={containerRef}
      className={styles.chart}
      role="img"
      aria-label="访问趋势折线图：访问量与独立访客"
    />
  );
}

export default TrendChart;
