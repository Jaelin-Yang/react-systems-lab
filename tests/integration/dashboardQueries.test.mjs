/**
 * BETE-28 / T17 AC-1：Dashboard 数据链集成（真实 effect + 真实 MSW HTTP）。
 *  - stats / trend / activities 三查询落地、缓存挂 dashboardKeys.*；
 *  - range 进 trend Query Key：7d↔30d 切换只换图表缓存条目，
 *    stats 缓存与 dataUpdatedAt 不动（只重拉图表区的缓存层证据）；
 *  - useDashboardRefresh：invalidate dashboard 域 → 三查询全部重拉；
 *  - MSW trend 端点 range 非法值回落 7d（枚举收窄惯例）。
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import { apiClient } from '@/api/client';
import { renderHook, waitFor } from '../helpers/renderHook.mjs';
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
