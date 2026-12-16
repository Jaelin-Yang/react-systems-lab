/**
 * BETE-31 T22（AC-2）：Profiler 测量驱动的渲染优化 —— render 次数断言。
 * 运行：npm test（node --test，Node 内置测试运行器，零新增依赖）。
 *
 * 裁定 4：测试只断言 render/commit 次数，【不】断言耗时；耗时数据走手工
 * 可复现测量（本文件 Profiler actualDuration 诊断输出）→ 录入
 * docs/performance-report.md T22，并由 Playground「重复渲染」实验演示。
 *
 * 计数手法（实证见报告 T22「测量方法」）：
 *  - mock.module 把被测组件的子组件换成计数代理（TrendBadge→StatCard、
 *    EmptyState→RecentActivityCard、PageHeader→DashboardView）；
 *  - 父级每次重渲染都会创建新的子元素 → 代理函数执行 +1；
 *  - memo bailout 时子元素引用不变，React 跳过 → 代理不执行。
 *    故代理计数 == 被测组件 render 次数。
 *  - 注：Profiler onRender 在被包裹子树的任意 commit 都会触发（含子组件
 *    内部 state 提交），不能用来隔离 memo bailout —— 只做 commit 同步与
 *    耗时诊断，计数一律走代理。
 *
 * 成对数据（全部可在本文件最终状态下复现，报告录入优化前实测）：
 *  - StatCard：无 memo 边界 24 次 vs memo 后 4 次（4 卡 × 6 次父渲染）；
 *  - RecentActivityCard：无 memo 6 次 / memo+内联 onToggle 6 次（击穿）/
 *    memo+稳定 onToggle 1 次；
 *  - DashboardView：本体每更新都渲染（未 memo），4 统计卡保持 4 次；
 *  - memo(DashboardView)：真实状态迁移序列 0 次 bailout → 已测不做。
 */
import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { URL } from 'node:url';
import { createElement, memo, Profiler, useState } from 'react';
// renderHook 先于 react-dom/client 求值：domShim 先于 createRoot 生效
import { waitFor } from '../helpers/renderHook.mjs';
import { createRoot } from 'react-dom/client';
import {
  buildTrendSeed,
  dashboardActivitiesSeed,
  dashboardStatsSeed,
} from '@/mocks/data/dashboard';

// ── 计数代理（mock 须先于被测模块首次求值，故置于动态 import 之前）────
let trendBadgeRenders = 0; // TrendBadge 代理 → StatCard render 次数
let emptyStateRenders = 0; // EmptyState 代理 → RecentActivityCard render 次数（items 空）
let pageHeaderRenders = 0; // PageHeader 代理 → DashboardView render 次数

mock.module('@/components/TrendBadge/TrendBadge', {
  exports: {
    default: (props) => {
      trendBadgeRenders += 1;
      return createElement('span', { 'data-proxy': 'trend' }, props.percent);
    },
  },
});
mock.module('@/components/EmptyState/EmptyState', {
  exports: {
    default: () => {
      emptyStateRenders += 1;
      return createElement('div', { 'data-proxy': 'empty' });
    },
  },
});
mock.module('@/components/PageHeader/PageHeader', {
  exports: {
    default: () => {
      pageHeaderRenders += 1;
      return createElement('header', { 'data-proxy': 'header' });
    },
  },
});
// 图表卡整块替换：真实 ChartSlot 挂载会动态 import echarts（node 下无 canvas），
// 且图表不在本文件计数口径内。
mock.module('@/features/dashboard/TrendChartCard', {
  exports: { default: () => createElement('div', { 'data-proxy': 'chart' }) },
});

const { default: DashboardView } = await import('@/features/dashboard/DashboardView');
const { default: RecentActivityCard, RecentActivityCard: RecentActivityCardPlain } =
  await import('@/features/dashboard/RecentActivityCard');
const { default: StatCardMemo, StatCard: StatCardPlain } =
  await import('@/components/StatCard/StatCard');

// ── 稳定 props（模块级常量：跨父渲染引用不变，memo 才可比较）──────────
const ICON = createElement('i');
const TONES = { users: 'info', products: 'success', requests: 'info', errors: 'error' };
const CARD_PROPS = dashboardStatsSeed.map((stat) => ({
  label: stat.label,
  value: stat.value,
  icon: ICON,
  tone: TONES[stat.key],
  trend: stat.trend,
}));

const noop = () => {};
const EMPTY_ACTIVITY = [];
const READY = {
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
  onToggleActivity: noop,
  onRefresh: noop,
  onRangeChange: noop,
  onRetryTrend: noop,
  onRetryOverview: noop,
};

/** 一次父级更新次数（模拟 DashboardPage 的状态/query 更新频率）。 */
const UPDATES = 5;

/**
 * 父级驱动器：模拟 DashboardPage —— 每次 force 触发父重渲染并重建子树元素。
 * Profiler 包裹做 commit 同步（onRender 任意 commit +1）与耗时诊断（不进断言）。
 */
function mountDriver(makeTree) {
  const container = globalThis.document.createElement('div');
  const root = createRoot(container);
  const state = { commits: 0, durations: [] };
  let setTick;
  function Driver() {
    const [tick, force] = useState(0);
    setTick = force;
    return createElement(
      Profiler,
      {
        id: 't22',
        onRender: (_id, _phase, actualDuration) => {
          state.commits += 1;
          state.durations.push(actualDuration);
        },
      },
      makeTree(tick),
    );
  }
  root.render(createElement(Driver));
  return {
    state,
    async ready() {
      await waitFor(() => state.commits >= 1 && setTick !== undefined, { message: '挂载 commit' });
    },
    async update(times) {
      for (let i = 1; i <= times; i++) {
        const target = state.commits + 1;
        setTick(i);
        await waitFor(() => state.commits >= target, { message: `第 ${i} 次父更新 commit` });
      }
    },
    unmount() {
      root.unmount();
    },
  };
}

/** 耗时诊断（裁定 4：只输出不断言；数据由人工抄录进性能报告）。 */
function logDurations(label, state) {
  const seq = state.durations.map((d) => d.toFixed(3)).join(', ');
  globalThis.console.log(
    `[T22][${label}] Profiler actualDuration（dev，ms，含子组件内部 commit）: [${seq}]`,
  );
}

test('T22 AC-2: memo(StatCard) —— 无 memo 边界 24 次 vs memo 后仅挂载 4 次', async () => {
  // 对照：命名导出 = 未 memo 实现（优化前行为，4 卡 × 6 次父渲染）
  trendBadgeRenders = 0;
  const plain = mountDriver(() =>
    createElement(
      'div',
      null,
      ...CARD_PROPS.map((props, i) => createElement(StatCardPlain, { key: i, ...props })),
    ),
  );
  try {
    await plain.ready();
    await plain.update(UPDATES);
    assert.equal(
      trendBadgeRenders,
      4 * (UPDATES + 1),
      `无 memo 边界应每次父更新都重渲染 4 卡，实际 ${trendBadgeRenders} 次`,
    );
    logDurations('StatCard 无 memo（优化前）', plain.state);
  } finally {
    plain.unmount();
  }

  // 优化后：默认导出 = memo(StatCard)，props 稳定 → 仅挂载渲染
  trendBadgeRenders = 0;
  const memoized = mountDriver(() =>
    createElement(
      'div',
      null,
      ...CARD_PROPS.map((props, i) => createElement(StatCardMemo, { key: i, ...props })),
    ),
  );
  try {
    await memoized.ready();
    await memoized.update(UPDATES);
    assert.equal(
      trendBadgeRenders,
      4,
      `memo(StatCard) 在 ${UPDATES} 次父更新后应保持挂载时的 4 次渲染，实际 ${trendBadgeRenders} 次`,
    );
    logDurations('StatCard memo（优化后）', memoized.state);
  } finally {
    memoized.unmount();
  }
});

test('T22 AC-2: RecentActivityCard —— 无 memo 6 次 / memo+内联 onToggle 击穿 6 次 / 稳定引用 1 次', async () => {
  // ① 无 memo 边界（优化前）：无论回调稳定与否，每次父更新都渲染
  emptyStateRenders = 0;
  const plainDriver = mountDriver(() =>
    createElement(RecentActivityCardPlain, {
      items: EMPTY_ACTIVITY,
      expanded: false,
      onToggle: noop,
    }),
  );
  try {
    await plainDriver.ready();
    await plainDriver.update(UPDATES);
    assert.equal(
      emptyStateRenders,
      UPDATES + 1,
      `无 memo 边界应渲染 ${UPDATES + 1} 次，实际 ${emptyStateRenders} 次`,
    );
  } finally {
    plainDriver.unmount();
  }

  // ② 问题场景：memo 已在位，但 onToggle 内联箭头（DashboardPage 优化前写法）→ 击穿
  emptyStateRenders = 0;
  const inlineDriver = mountDriver(() =>
    createElement(RecentActivityCard, {
      items: EMPTY_ACTIVITY,
      expanded: false,
      onToggle: () => {},
    }),
  );
  try {
    await inlineDriver.ready();
    await inlineDriver.update(UPDATES);
    assert.equal(
      emptyStateRenders,
      UPDATES + 1,
      `内联 onToggle 应击穿 memo（${UPDATES + 1} 次），实际 ${emptyStateRenders} 次`,
    );
    logDurations('RecentActivityCard 内联 onToggle（问题场景）', inlineDriver.state);
  } finally {
    inlineDriver.unmount();
  }

  // ③ 优化后：memo + useCallback 稳定引用 → 仅挂载 1 次
  emptyStateRenders = 0;
  const stableDriver = mountDriver(() =>
    createElement(RecentActivityCard, {
      items: EMPTY_ACTIVITY,
      expanded: false,
      onToggle: noop,
    }),
  );
  try {
    await stableDriver.ready();
    await stableDriver.update(UPDATES);
    assert.equal(
      emptyStateRenders,
      1,
      `memo + 稳定 onToggle 应仅挂载渲染 1 次，实际 ${emptyStateRenders} 次`,
    );
    logDurations('RecentActivityCard 稳定 onToggle（优化后）', stableDriver.state);
  } finally {
    stableDriver.unmount();
  }
});

test('T22 AC-2: DashboardView 稳定 props —— 视图本体 6 次重渲染，4 统计卡保持挂载 4 次', async () => {
  trendBadgeRenders = 0;
  pageHeaderRenders = 0;
  const driver = mountDriver(() => createElement(DashboardView, READY));
  try {
    await driver.ready();
    await driver.update(UPDATES);
    // 视图本体未 memo（见下一条「已测不做」）：每次父更新都渲染
    assert.equal(
      pageHeaderRenders,
      UPDATES + 1,
      `DashboardView 本体应渲染 ${UPDATES + 1} 次，实际 ${pageHeaderRenders} 次`,
    );
    // 子组件已 memo：统计卡不随视图重渲染而重渲染
    assert.equal(
      trendBadgeRenders,
      4,
      `4 张统计卡在 ${UPDATES} 次父更新后应保持挂载时的 4 次渲染，实际 ${trendBadgeRenders} 次`,
    );
    logDurations('DashboardView 稳定 props（children 已 memo）', driver.state);
  } finally {
    driver.unmount();
  }
});

test('T22 AC-2 已测不做: memo(DashboardView) —— 真实状态迁移序列 0 次 bailout（稳定 props 对照可 bailout）', async () => {
  const MemoView = memo(DashboardView);

  // ① 真实状态迁移序列：每次更新至少一个真实页面会变的 prop
  //（activityExpanded / refreshing / range / announcement）→ compare 全失败
  pageHeaderRenders = 0;
  const transitions = mountDriver((tick) =>
    createElement(MemoView, {
      ...READY,
      activityExpanded: tick % 2 === 1,
      refreshing: tick === 2,
      range: tick === 3 ? '30d' : '7d',
      announcement: tick >= 4 ? `数据已刷新 ${tick}` : '',
    }),
  );
  try {
    await transitions.ready();
    await transitions.update(UPDATES);
    assert.equal(
      pageHeaderRenders,
      UPDATES + 1,
      `真实状态迁移序列下 memo(DashboardView) 应无 bailout（渲染 ${UPDATES + 1} 次），实际 ${pageHeaderRenders} 次`,
    );
    logDurations('memo(DashboardView) 真实迁移序列', transitions.state);
  } finally {
    transitions.unmount();
  }

  // ② 对照：props 全程不变 → memo 机制成立（bailout 停在挂载 1 次）。
  //    该场景仅对应父级「纯噪声重渲染」，真实页面每次用户操作都会改 prop → 不做。
  pageHeaderRenders = 0;
  const stable = mountDriver(() => createElement(MemoView, READY));
  try {
    await stable.ready();
    await stable.update(UPDATES);
    assert.equal(
      pageHeaderRenders,
      1,
      `稳定 props 下 memo(DashboardView) 应 bailout 停在 1 次，实际 ${pageHeaderRenders} 次`,
    );
    logDurations('memo(DashboardView) 稳定 props 对照', stable.state);
  } finally {
    stable.unmount();
  }
});

test('T22 AC-2: DashboardPage 源码 —— onToggleActivity 走 useCallback（memo 前提接线）', () => {
  const page = readFileSync(
    new URL('../../src/features/dashboard/DashboardPage.tsx', import.meta.url),
    'utf8',
  );
  assert.match(
    page,
    /const handleToggleActivity = useCallback\(\(\) => \{\s*setActivityExpanded\(\(prev\) => !prev\);\s*\}, \[\]\)/,
    'handleToggleActivity 应为 useCallback(() => setActivityExpanded(prev => !prev), [])',
  );
  assert.ok(
    page.includes('onToggleActivity={handleToggleActivity}'),
    'DashboardView 应接收稳定引用 handleToggleActivity',
  );
  assert.ok(
    !page.includes('onToggleActivity={() =>'),
    'onToggleActivity 不得再用内联箭头（会击穿 memo(RecentActivityCard)）',
  );
});
