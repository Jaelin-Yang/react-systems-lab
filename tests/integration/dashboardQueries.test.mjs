/**
 * BETE-28 / T17 AC-1：Dashboard 数据链集成（真实 effect + 真实 MSW HTTP）。
 *  - stats / trend / activities 三查询落地、缓存挂 dashboardKeys.*；
 *  - range 进 trend Query Key：7d↔30d 切换只换图表缓存条目，
 *    stats 缓存与 dataUpdatedAt 不动（只重拉图表区的缓存层证据）；
 *  - useDashboardRefresh：invalidate dashboard 域 → 三查询全部重拉；
 *  - MSW trend 端点 range 非法值回落 7d（枚举收窄惯例）；
 *  - BETE-30 AC-1：stats/activities 失败 → DashboardPage 渲染级行为测试
 *    （ErrorState role=alert + 点重试触发两查询 refetch）。
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { URL } from 'node:url';
import { createElement } from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import { apiClient } from '@/api/client';
// renderHook 必须先于 react-dom/client 求值：domShim 先于 createRoot 生效
import { renderHook, waitFor } from '../helpers/renderHook.mjs';
import { createRoot } from 'react-dom/client';
import { http, HttpResponse } from 'msw';
import DashboardPage from '@/features/dashboard/DashboardPage';
import {
  useDashboardActivitiesQuery,
  useDashboardRefresh,
  useDashboardStatsQuery,
  useDashboardTrendQuery,
} from '@/features/dashboard/hooks/queries';
import { getDashboardTrend } from '@/api/dashboard';
import { createQueryClient } from '@/api/queryClient';
import { dashboardKeys } from '@/api/queryKeys';
import { createMockServer } from '@/mocks/server';

// node 下 axios 需要绝对地址（与 queries.test.mjs 同惯例）
apiClient.defaults.baseURL = 'http://localhost';

/** 用例级环境：独立 MSW server + 独立 QueryClient（互不污染缓存与网络）。 */
async function withQueryEnv(fn) {
  const server = createMockServer('success');
  server.listen({ onUnhandledFrame: 'bypass' });
  const client = createQueryClient({ defaultOptions: { queries: { retryDelay: () => 0 } } });
  const wrapper = ({ children }) => createElement(QueryClientProvider, { client }, children);
  try {
    await fn({ client, wrapper });
  } finally {
    client.clear();
    server.close();
  }
}

test('AC-1：stats/trend/activities 落地并挂 dashboardKeys 缓存条目', async () => {
  await withQueryEnv(async ({ client, wrapper }) => {
    const view = renderHook(
      () => ({
        stats: useDashboardStatsQuery(),
        trend: useDashboardTrendQuery('7d'),
        activities: useDashboardActivitiesQuery(),
      }),
      { wrapper },
    );
    try {
      await waitFor(
        () =>
          view.result.current?.stats.data &&
          view.result.current.trend.data &&
          view.result.current.activities.data,
        { message: 'dashboard 三查询加载' },
      );
      const { stats, trend, activities } = view.result.current;

      assert.equal(stats.data.length, 4, '统计卡应为 4 项');
      assert.equal(trend.data.range, '7d');
      assert.equal(trend.data.points.length, 7, '7d 应为 7 个趋势点');
      assert.equal(activities.data.length, 5, '活动应为 5 条');
      // 确定性种子：同 range 结果可预期（首点日期来自固定锚点）
      assert.match(trend.data.points[0].date, /^\d{4}-\d{2}-\d{2}$/);

      // 缓存条目与 Key 约定一一对应（Key 结构的可观察面）
      assert.deepEqual(client.getQueryData(dashboardKeys.stats()), stats.data);
      assert.deepEqual(client.getQueryData(dashboardKeys.trend('7d')), trend.data);
      assert.deepEqual(client.getQueryData(dashboardKeys.activities()), activities.data);
    } finally {
      view.unmount();
    }
  });
});

test('AC-1：range 进 trend Key —— 切 30d 只换图表缓存，stats 不重拉', async () => {
  await withQueryEnv(async ({ client, wrapper }) => {
    const view = renderHook(
      (props) => ({
        stats: useDashboardStatsQuery(),
        trend: useDashboardTrendQuery(props.range),
      }),
      { wrapper, initialProps: { range: '7d' } },
    );
    try {
      await waitFor(() => view.result.current?.stats.data && view.result.current.trend.data, {
        message: '7d 首屏加载',
      });
      const statsStamp = view.result.current.stats.dataUpdatedAt;
      const statsData = view.result.current.stats.data;

      view.render({ range: '30d' });
      await waitFor(() => view.result.current.trend.data?.range === '30d', {
        message: '30d 趋势加载',
      });
      assert.equal(view.result.current.trend.data.points.length, 30, '30d 应为 30 个趋势点');

      // 旧 7d 缓存条目保留（换 Key 不清旧缓存）
      assert.ok(client.getQueryData(dashboardKeys.trend('7d')) !== undefined, '7d 缓存应保留');
      // 只重拉图表区的缓存层证据：stats 未被触碰
      assert.equal(view.result.current.stats.dataUpdatedAt, statsStamp, 'range 切换不应重拉 stats');
      assert.deepEqual(view.result.current.stats.data, statsData, 'stats 数据不应变化');
    } finally {
      view.unmount();
    }
  });
});

test('AC-1：useDashboardRefresh 失效 dashboard 域 → 三查询全部重拉', async () => {
  await withQueryEnv(async ({ wrapper }) => {
    const view = renderHook(
      () => ({
        stats: useDashboardStatsQuery(),
        trend: useDashboardTrendQuery('7d'),
        activities: useDashboardActivitiesQuery(),
        refresh: useDashboardRefresh(),
      }),
      { wrapper },
    );
    try {
      await waitFor(
        () =>
          view.result.current?.stats.data &&
          view.result.current.trend.data &&
          view.result.current.activities.data,
        { message: '首屏三查询加载' },
      );
      const before = {
        stats: view.result.current.stats.dataUpdatedAt,
        trend: view.result.current.trend.dataUpdatedAt,
        activities: view.result.current.activities.dataUpdatedAt,
      };

      await view.result.current.refresh();
      await waitFor(
        () =>
          view.result.current.stats.dataUpdatedAt > before.stats &&
          view.result.current.trend.dataUpdatedAt > before.trend &&
          view.result.current.activities.dataUpdatedAt > before.activities,
        { message: 'invalidate 后三查询重拉' },
      );
    } finally {
      view.unmount();
    }
  });
});

test('AC-1：MSW trend range 非法值回落 7d（service 直连）', async () => {
  const server = createMockServer('success');
  server.listen({ onUnhandledFrame: 'bypass' });
  try {
    const series = await getDashboardTrend('90d');
    assert.equal(series.range, '7d', '非法 range 应服务端回落 7d');
    assert.equal(series.points.length, 7, '回落序列长度应为 7');
  } finally {
    server.close();
  }
});

// ---------- BETE-30 AC-1：DashboardPage 渲染级行为测试所需的 shim 树工具 ----------
// createRoot 挂载下没有 querySelector / 真实事件委托（domShim 的
// addEventListener 是 no-op），只能沿 React 写入的 children 数组遍历，
// 并直接读取宿主节点上的 __reactProps$ 调用 onClick。

/** 深度优先遍历 shim 节点树（children 由 React appendChild 写入）。 */
function walkShim(node, visit) {
  visit(node);
  for (const child of node.children ?? []) walkShim(child, visit);
}

/** 找第一个 role="alert" 节点（ErrorState 根标记）。 */
function findAlertNode(container) {
  let found = null;
  walkShim(container, (node) => {
    if (found === null && node.attributes?.role === 'alert') found = node;
  });
  return found;
}

/**
 * 收集子树文本：React 对纯文本子节点走 `node.textContent` 直写（shim 不产生
 * #text 子节点），对数组子节点才走 createTextNode —— 两条路径都要覆盖。
 */
function shimText(node) {
  let out = '';
  walkShim(node, (current) => {
    if (current.nodeType === 3) {
      out += current.data ?? '';
      return;
    }
    if (current.textContent) out += current.textContent;
  });
  return out;
}

/** 读取宿主节点上 React 写入的 props（含 antd 包装后的 onClick）。 */
function hostReactProps(node) {
  const key = Object.keys(node).find((name) => name.startsWith('__reactProps$'));
  return key === undefined ? undefined : node[key];
}

test('BETE-30 AC-1：stats/activities 失败 → ErrorState(role=alert)，点重试触发两查询 refetch', async () => {
  const server = createMockServer('success');
  server.listen({ onUnhandledFrame: 'bypass' });
  // 按请求起点计数（request:start）：一次失败 = 一次请求（retry 关闭，见下）
  const counts = { stats: 0, activities: 0 };
  server.events.on('request:start', ({ request }) => {
    const { pathname } = new URL(request.url);
    if (pathname.endsWith('/api/dashboard/stats')) counts.stats += 1;
    if (pathname.endsWith('/api/dashboard/activities')) counts.activities += 1;
  });
  server.use(
    http.get('*/api/dashboard/stats', () => HttpResponse.json({}, { status: 500 })),
    http.get('*/api/dashboard/activities', () => HttpResponse.json({}, { status: 500 })),
  );
  // 500 是确定性失败：关掉重试让「一次失败 = 一次请求」，refetch 计数可精确断言
  const client = createQueryClient({
    defaultOptions: { queries: { retryDelay: () => 0, retry: false } },
  });
  const container = globalThis.document.createElement('div');
  const root = createRoot(container);
  try {
    root.render(createElement(QueryClientProvider, { client }, createElement(DashboardPage)));

    // 1) 两查询失败 → 整体错误态渲染（而非静默空态）
    const alertNode = await waitFor(() => findAlertNode(container), {
      message: 'ErrorState(role=alert) 渲染',
    });
    assert.match(
      shimText(alertNode),
      /Dashboard 数据加载失败/,
      'role=alert 应为 Dashboard 整体错误态标题',
    );
    assert.equal(counts.stats, 1, 'stats 应已失败一次');
    assert.equal(counts.activities, 1, 'activities 应已失败一次');

    // 2) 点重试按钮 → handleRetryOverview 同时 refetch 两个查询。
    //    shim 下事件委托不挂监听，直接调用按钮 props.onClick（antd Button
    //    handleClick → DashboardPage 的 onRetryOverview 真实接线）。
    const retryButton = collectButtons(alertNode)[0];
    assert.ok(retryButton, 'ErrorState 应有重试按钮');
    assert.match(shimText(retryButton), /重\s?试/, '按钮文案应为重试');
    const retryProps = hostReactProps(retryButton);
    assert.ok(retryProps?.onClick, '重试按钮应挂有 onClick 接线');
    retryProps.onClick({});

    await waitFor(() => counts.stats >= 2 && counts.activities >= 2, {
      message: '重试后 stats/activities 各重拉一次',
    });
  } finally {
    root.unmount();
    client.clear();
    server.close();
  }
});

/** 收集子树内全部 BUTTON 宿主节点。 */
function collectButtons(node) {
  const out = [];
  walkShim(node, (current) => {
    if (current.tagName === 'BUTTON') out.push(current);
  });
  return out;
}
