/**
 * BETE-28 / T17：Dashboard 接线（service/Query + ECharts 趋势图）。
 *  - AC-1 结构：唯一 h1、4 统计卡、趋势/活动双栏、底部更新时间（无演示数据标记）；
 *  - 状态分支：首屏骨架 / 趋势空态 / 趋势错误态（仅图表区替换）/ 活动空态；
 *  - 刷新：主按钮 loading + aria-live 播报；
 *  - AC-2：图表懒加载（ChartSlot 动态 import + echarts 按需动态 import 独立 chunk）、
 *    L2 §5.2 规范色、图表局部 ErrorBoundary 兜底（白盒驱动）；
 *  - AC-6：features/dashboard 零 mock import、页面级演示数据文件已删除；
 *  - 响应式预留（4/2/1 网格、图表 320/280/240）走 ui-regression 浏览器计算样式实测。
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { URL } from 'node:url';
import { createElement } from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import { renderToString } from '../helpers/render.mjs';
import { createQueryClient } from '@/api/queryClient';
import DashboardPage from '@/features/dashboard/DashboardPage';
import DashboardView from '@/features/dashboard/DashboardView';
import RecentActivityCard from '@/features/dashboard/RecentActivityCard';
import { ChartErrorBoundary } from '@/features/dashboard/TrendChartCard';
import {
  buildTrendSeed,
  dashboardActivitiesSeed,
  dashboardStatsSeed,
} from '@/mocks/data/dashboard';

function countH1(html) {
  return (html.match(/<h1[\s>]/g) ?? []).length;
}

const READY_PROPS = {
  status: 'ready',
  refreshing: false,
  updatedAt: '2026-12-13 10:00:00',
  announcement: '',
  stats: dashboardStatsSeed,
  range: '7d',
  chartLoading: false,
  trendState: 'ready',
  trendPoints: buildTrendSeed('7d'),
  trendErrorDetail: 'GET /api/dashboard/trend → HTTP 500',
  overviewError: null,
  activityItems: dashboardActivitiesSeed,
  activityExpanded: false,
  onToggleActivity() {},
  onRefresh() {},
  onRangeChange() {},
  onRetryTrend() {},
  onRetryOverview() {},
};

function renderReady(overrides = {}) {
  return renderToString(createElement(DashboardView, { ...READY_PROPS, ...overrides }));
}

test('AC-1: 就绪态唯一 h1 + 四张统计卡与关键区块齐备', () => {
  const html = renderReady();
  assert.equal(countH1(html), 1, '应有且仅有一个 h1');
  assert.match(html, /<h1[^>]*>Dashboard<\/h1>/);
  for (const value of ['12,538', '8,320', '1.2M', '346']) {
    assert.ok(html.includes(value), `统计值 ${value} 缺失`);
  }
  for (const text of ['用户数', '商品数', '请求次数', '错误次数']) {
    assert.ok(html.includes(text), `指标名 ${text} 缺失`);
  }
  assert.ok(html.includes('访问趋势'), '趋势卡标题缺失');
  assert.ok(html.includes('最近活动'), '活动卡标题缺失');
  assert.ok(html.includes('7天') && html.includes('30天'), 'Segmented 时间切换缺失');
  assert.ok(html.includes('访问量') && html.includes('独立访客'), '图例缺失');
  assert.ok(html.includes('更新于 2026-12-13 10:00:00'), '更新时间缺失');
  assert.ok(!html.includes('演示数据'), 'T17 接线后不应再有演示数据标记');
  assert.match(html, /ant-btn-primary/, '刷新数据应为主按钮');
  assert.ok(html.includes('刷新数据'), '刷新按钮文案缺失');
});

test('AC-1: 趋势空态仅替换图表区，统计卡与活动不受影响', () => {
  const html = renderReady({ trendState: 'empty' });
  assert.ok(html.includes('暂无趋势数据'), '空态标题缺失');
  assert.ok(html.includes('12,538'), '统计卡不应被空态替换');
  assert.ok(html.includes('张三'), '活动列表不应被空态替换');
  assert.ok(!html.includes('role="alert"'), '空态不应出现错误告警');
});

test('AC-1: 趋势错误态仅替换图表区，含重试与请求路径', () => {
  const html = renderReady({ trendState: 'error' });
  assert.match(html, /role="alert"/, '错误态应有 role="alert"');
  assert.ok(html.includes('趋势数据加载失败'), '错误标题缺失');
  assert.ok(html.includes('GET /api/dashboard/trend'), '错误详情缺失');
  assert.ok(html.includes('重试'), '重试按钮缺失');
  assert.ok(html.includes('12,538'), '统计卡不应被错误态替换');
  assert.ok(html.includes('张三'), '活动列表不应被错误态替换');
  assert.ok(!html.includes('暂无趋势数据'), '不应同时出现空态');
});

test('BETE-29 AC-2: stats/activities 失败 → 整体 ErrorState（含重试），PageHeader 保留', () => {
  const html = renderReady({
    overviewError: 'GET /api/dashboard/stats → HTTP 500；GET /api/dashboard/activities → HTTP 500',
    stats: [],
    activityItems: [],
  });
  assert.equal(countH1(html), 1, '错误态也应有唯一 h1');
  assert.match(html, /role="alert"/, '错误态应有 role="alert"');
  assert.ok(html.includes('Dashboard 数据加载失败'), '错误标题缺失');
  assert.ok(html.includes('GET /api/dashboard/stats'), 'stats 错误详情缺失');
  assert.ok(html.includes('GET /api/dashboard/activities'), 'activities 错误详情缺失');
  assert.ok(/重\s?试/.test(html), '重试按钮缺失');
  // 不再静默渲染空态：统计卡/趋势卡/活动卡整体被替换
  assert.ok(!html.includes('12,538'), '错误态不应渲染统计值');
  assert.ok(!html.includes('访问趋势'), '错误态不应渲染趋势卡');
  assert.ok(!html.includes('最近活动'), '错误态不应渲染活动卡');
  // PageHeader 与刷新入口保留在错误态之外（刷新可作另一条恢复路径）
  assert.ok(html.includes('刷新数据'), 'PageHeader 刷新入口应保留');
});

test('BETE-29 AC-2/AC-4: DashboardPage 源码 —— 错误派生与重试接线 + useCallback 稳定依赖', () => {
  const dir = new URL('../../src/features/dashboard/', import.meta.url);
  const page = readFileSync(new URL('DashboardPage.tsx', dir), 'utf8');

  // AC-2：stats/activities 错误分支派生 overviewError 并下传 view
  assert.ok(page.includes('if (statsQuery.isError)'), 'stats 错误分支缺失');
  assert.ok(page.includes('if (activitiesQuery.isError)'), 'activities 错误分支缺失');
  assert.ok(page.includes('overviewError='), 'overviewError 应下传 DashboardView');
  assert.ok(page.includes('onRetryOverview='), 'onRetryOverview 应下传 DashboardView');

  // AC-4：handleRetryTrend 依赖解构出的稳定 refetch，不再挂整个查询对象
  assert.match(
    page,
    /useCallback\(\(\) => \{\s*void refetchTrend\(\);\s*\}, \[refetchTrend\]\)/,
    'handleRetryTrend 应为 void refetchTrend() 且依赖 [refetchTrend]',
  );
  assert.ok(!/\}, \[trendQuery\]\);/.test(page), 'handleRetryTrend 不应再依赖整个 trendQuery 对象');

  const view = readFileSync(new URL('DashboardView.tsx', dir), 'utf8');
  assert.ok(view.includes('overviewError'), 'DashboardView 应声明 overviewError prop');
  assert.ok(view.includes('onRetryOverview'), 'DashboardView 应声明 onRetryOverview prop');
  assert.ok(view.includes('Dashboard 数据加载失败'), 'DashboardView 应渲染 ErrorState 标题');
  assert.ok(view.includes('ErrorState'), 'DashboardView 应接入 ErrorState 组件');
});

test('AC-1: 活动空态展示 EmptyState，统计卡仍在', () => {
  const html = renderReady({ activityItems: [] });
  assert.ok(html.includes('暂无最近活动'), '活动空态标题缺失');
  assert.ok(html.includes('12,538'), '统计卡不应被活动空态替换');
  assert.ok(!html.includes('全部'), '无活动时不应出现「全部」入口');
});

test('AC-1: 首屏骨架（DashboardPage SSR 初始态，Query 挂起即骨架）', () => {
  // useQuery 需要 Provider；SSR 不跑 effect → 查询恒挂起 → 骨架分支
  const client = createQueryClient();
  try {
    const html = renderToString(
      createElement(QueryClientProvider, { client }, createElement(DashboardPage)),
    );
    assert.equal(countH1(html), 1, '骨架态也应有唯一 h1');
    assert.match(html, /role="status"/, '骨架应有 role="status"');
    assert.match(html, /ant-skeleton/, '应渲染 antd Skeleton');
    assert.ok(html.includes('Dashboard 加载中'), '骨架缺少读屏文案');
    assert.ok(!html.includes('12,538'), '骨架态不应渲染统计值');
    assert.ok(html.includes('刷新数据'), '骨架态刷新入口仍可用');
  } finally {
    client.clear();
  }
});

test('AC-1: 图表区局部加载只影响图表（role=status 趋势加载中）', () => {
  const html = renderReady({ chartLoading: true });
  assert.ok(html.includes('趋势加载中'), '图表局部加载文案缺失');
  assert.ok(html.includes('12,538'), '统计卡不应受图表加载影响');
  assert.ok(html.includes('张三'), '活动列表不应受图表加载影响');
});

test('AC-1: 刷新 loading 防重复 + aria-live 播报刷新结果', () => {
  const idle = renderReady();
  assert.match(idle, /aria-live="polite"/, '缺少 aria-live 播报区');

  const loading = renderReady({ refreshing: true, announcement: '数据已刷新' });
  assert.match(loading, /ant-btn-loading/, '刷新中按钮应有 loading 态');
  assert.match(loading, /aria-live="polite"[^>]*>数据已刷新</, '播报区应包含刷新结果');
});

test('AC-1: 活动卡默认折叠 3 条，「全部」展开全部且 aria-expanded 正确', () => {
  const collapsed = renderToString(
    createElement(RecentActivityCard, {
      items: dashboardActivitiesSeed,
      expanded: false,
      onToggle() {},
    }),
  );
  assert.ok(collapsed.includes('张三'), '折叠态应展示首条活动');
  assert.ok(collapsed.includes('王五') === false, '折叠态不应展示第 4 条');
  assert.match(collapsed, /aria-expanded="false"/, '折叠态 aria-expanded 应为 false');
  assert.ok(collapsed.includes('全部'), '折叠态按钮文案应为「全部」');

  const expanded = renderToString(
    createElement(RecentActivityCard, {
      items: dashboardActivitiesSeed,
      expanded: true,
      onToggle() {},
    }),
  );
  assert.ok(expanded.includes('王五'), '展开态应展示全部活动');
  assert.match(expanded, /aria-expanded="true"/, '展开态 aria-expanded 应为 true');
  assert.ok(expanded.includes('收起'), '展开态按钮文案应为「收起」');
});

test('AC-2: 图表懒加载 + echarts 按需动态 import（独立 chunk 可观察）', () => {
  const dir = new URL('../../src/features/dashboard/', import.meta.url);
  const card = readFileSync(new URL('TrendChartCard.tsx', dir), 'utf8');
  // 懒加载载体：ChartSlot 挂载时动态 import（React.lazy 在 render 期创建组件，
  // 与 react-hooks/static-components 冲突，改 effect 动态 import，chunk 语义不变）
  assert.ok(
    card.includes("import('./TrendChart')"),
    'TrendChartCard 应以动态 import 懒加载图表组件',
  );
  assert.ok(
    !/from ['"]\.\/TrendChart['"]/.test(card),
    'TrendChart 不应被静态 import（懒加载前提）',
  );
  const cardImports = card.match(/^import[\s\S]*?from\s+['"][^'"]+['"];?$/gm) ?? [];
  for (const statement of cardImports) {
    assert.ok(!statement.includes('echarts'), `TrendChartCard 不应依赖 echarts：${statement}`);
  }

  const chart = readFileSync(new URL('TrendChart.tsx', dir), 'utf8');
  for (const spec of [
    'echarts/core',
    'echarts/charts',
    'echarts/components',
    'echarts/renderers',
  ]) {
    assert.ok(chart.includes(`import('${spec}')`), `应动态 import ${spec}（独立 chunk）`);
  }
  // 运行时不得静态 import echarts（type-only 声明行豁免）
  const runtimeImportLines = chart
    .split('\n')
    .filter((line) => line.includes('from') && !line.includes('import type'));
  for (const line of runtimeImportLines) {
    assert.ok(!line.includes('echarts'), `不应静态 import echarts 运行时模块：${line}`);
  }
  assert.ok(chart.includes('LineChart') && chart.includes('CanvasRenderer'), '按需注册项缺失');
  // L2 §5.2 规范色
  for (const color of ['#2563EB', '#93C5FD', '#E5E7EB', '#6B7280']) {
    assert.ok(chart.includes(color), `L2 §5.2 色值 ${color} 缺失`);
  }
});

test('AC-2: 图表局部 ErrorBoundary 兜底（仅图表区，重试上抛父级）', () => {
  // 类组件无法走函数渲染路径，白盒驱动同 PageErrorBoundary（SSR 无 ErrorBoundary）
  const children = createElement('div', null, '图表子树');
  let retryCalls = 0;
  const boundary = new ChartErrorBoundary({
    children,
    onRetry: () => {
      retryCalls += 1;
    },
  });
  boundary.state = { error: null };

  const okHtml = renderToString(boundary.render());
  assert.ok(okHtml.includes('图表子树'), '正常态应透传 children');

  boundary.state = ChartErrorBoundary.getDerivedStateFromError(new Error('echarts chunk 加载失败'));
  const errHtml = renderToString(boundary.render());
  assert.match(errHtml, /role="alert"/, '兜底应为告警态');
  assert.ok(errHtml.includes('趋势图表加载失败'), '兜底标题缺失');
  assert.ok(errHtml.includes('echarts chunk 加载失败'), '错误详情应展示原始消息');
  assert.ok(errHtml.includes('统计卡与最近活动不受影响'), '隔离说明缺失');
  assert.ok(!errHtml.includes('图表子树'), '出错后不应再渲染图表子树');
  assert.ok(errHtml.includes('重试'), '重试按钮缺失');

  boundary.handleRetry();
  assert.equal(retryCalls, 1, '重试应回调父级（重建 lazy + 重挂载边界）');
});

test('AC-6: features/dashboard 零 mock import，页面走 Query hooks，演示数据文件已删除', () => {
  const dir = new URL('../../src/features/dashboard/', import.meta.url);
  const files = [
    'DashboardPage.tsx',
    'DashboardView.tsx',
    'TrendChartCard.tsx',
    'TrendChart.tsx',
    'RecentActivityCard.tsx',
    'DashboardSkeleton.tsx',
    'hooks/queries.ts',
  ];
  for (const file of files) {
    const source = readFileSync(new URL(file, dir), 'utf8');
    const imports = source.match(/^import[\s\S]*?from\s+['"][^'"]+['"];?$/gm) ?? [];
    for (const statement of imports) {
      assert.ok(!/mock/i.test(statement), `${file} 不应 import mock：${statement}`);
    }
  }

  assert.ok(!existsSync(new URL('placeholderData.ts', dir)), '页面级演示数据文件应已删除（T17）');

  const page = readFileSync(new URL('DashboardPage.tsx', dir), 'utf8');
  for (const hook of [
    'useDashboardStatsQuery',
    'useDashboardTrendQuery',
    'useDashboardActivitiesQuery',
    'useDashboardRefresh',
  ]) {
    assert.ok(page.includes(hook), `DashboardPage 应使用 ${hook}`);
  }
  assert.ok(!page.includes('placeholderData'), 'DashboardPage 不应再引用 placeholderData');
  assert.ok(!page.includes('setTimeout'), 'T17 后不应再有演示定时器');
});

// 响应式预留（统计卡网格 4/2/1、图表容器 320/280/240）不再做源码/less 字符串断言：
// 走 ui-regression.test.mjs 六视口浏览器计算样式实测（getComputedStyle 解析后断言）。
