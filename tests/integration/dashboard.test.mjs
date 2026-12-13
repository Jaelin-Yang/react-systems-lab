/**
 * BETE-23 / UI-04：Dashboard 页面（容器 + 区块组件）。
 *  - AC-1 结构：唯一 h1、4 统计卡、趋势/活动双栏、底部更新时间与演示数据标记；
 *  - 状态分支：首屏骨架 / 趋势空态 / 趋势错误态（仅图表区替换）/ 活动空态；
 *  - 刷新：主按钮 loading + aria-live 播报；
 *  - AC-6：页面级演示数据明确标记，features 不 import mock 文件；
 *  - 响应式预留（4/2/1 网格、图表 320/280/240）走源码级断言。
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { URL } from 'node:url';
import { createElement } from 'react';
import { renderToString } from '../helpers/render.mjs';
import DashboardPage from '@/features/dashboard/DashboardPage';
import DashboardView from '@/features/dashboard/DashboardView';
import RecentActivityCard from '@/features/dashboard/RecentActivityCard';
import { DEMO_ACTIVITIES } from '@/features/dashboard/placeholderData';

function countH1(html) {
  return (html.match(/<h1[\s>]/g) ?? []).length;
}

const READY_PROPS = {
  status: 'ready',
  refreshing: false,
  updatedAt: '2026-12-13 10:00:00',
  announcement: '',
  range: '7d',
  chartLoading: false,
  trendState: 'ready',
  activityItems: DEMO_ACTIVITIES,
  activityExpanded: false,
  onToggleActivity() {},
  onRefresh() {},
  onRangeChange() {},
  onRetryTrend() {},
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
  assert.ok(html.includes('演示数据'), '演示数据标记缺失');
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

test('AC-1: 活动空态展示 EmptyState，统计卡仍在', () => {
  const html = renderReady({ activityItems: [] });
  assert.ok(html.includes('暂无最近活动'), '活动空态标题缺失');
  assert.ok(html.includes('12,538'), '统计卡不应被活动空态替换');
  assert.ok(!html.includes('全部'), '无活动时不应出现「全部」入口');
});

test('AC-1: 首屏骨架（DashboardPage SSR 初始态）', () => {
  const html = renderToString(createElement(DashboardPage));
  assert.equal(countH1(html), 1, '骨架态也应有唯一 h1');
  assert.match(html, /role="status"/, '骨架应有 role="status"');
  assert.match(html, /ant-skeleton/, '应渲染 antd Skeleton');
  assert.ok(html.includes('Dashboard 加载中'), '骨架缺少读屏文案');
  assert.ok(!html.includes('12,538'), '骨架态不应渲染统计值');
  assert.ok(html.includes('刷新数据'), '骨架态刷新入口仍可用');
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
      items: DEMO_ACTIVITIES,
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
      items: DEMO_ACTIVITIES,
      expanded: true,
      onToggle() {},
    }),
  );
  assert.ok(expanded.includes('王五'), '展开态应展示全部活动');
  assert.match(expanded, /aria-expanded="true"/, '展开态 aria-expanded 应为 true');
  assert.ok(expanded.includes('收起'), '展开态按钮文案应为「收起」');
});

test('AC-6: 页面级演示数据明确标记，features/dashboard 不 import mock 文件', () => {
  const dir = new URL('../../src/features/dashboard/', import.meta.url);
  const files = [
    'DashboardPage.tsx',
    'DashboardView.tsx',
    'TrendChartCard.tsx',
    'RecentActivityCard.tsx',
    'DashboardSkeleton.tsx',
    'placeholderData.ts',
  ];
  for (const file of files) {
    const source = readFileSync(new URL(file, dir), 'utf8');
    const imports = source.match(/^import[\s\S]*?from\s+['"][^'"]+['"];?$/gm) ?? [];
    for (const statement of imports) {
      assert.ok(!/mock/i.test(statement), `${file} 不应 import mock：${statement}`);
    }
  }
  const data = readFileSync(new URL('placeholderData.ts', dir), 'utf8');
  assert.match(data, /页面级演示数据/, '演示数据文件缺少页面级标记');
  assert.match(data, /非接口返回/, '演示数据文件缺少「非接口返回」标记');
});

test('AC-1: 图表容器按断点预留 320/280/240，统计卡网格 4/2/1（源码级）', () => {
  const chartLess = readFileSync(
    new URL('../../src/features/dashboard/TrendChartCard.module.less', import.meta.url),
    'utf8',
  );
  assert.match(chartLess, /height:\s*320px/, '桌面图表高度应为 320px');
  assert.match(chartLess, /@media \(max-width: 1199px\)[\s\S]*?height:\s*280px/, '平板应为 280px');
  assert.match(chartLess, /@media \(max-width: 767px\)[\s\S]*?height:\s*240px/, '移动应为 240px');

  const viewLess = readFileSync(
    new URL('../../src/features/dashboard/DashboardView.module.less', import.meta.url),
    'utf8',
  );
  assert.match(viewLess, /grid-template-columns:\s*repeat\(4, 1fr\)/, '桌面应为 4 列');
  assert.match(viewLess, /@media \(max-width: 1199px\)[\s\S]*?repeat\(2, 1fr\)/, '平板应为 2 列');
  assert.match(
    viewLess,
    /@media \(max-width: 767px\)[\s\S]*?grid-template-columns:\s*1fr/,
    '移动应为 1 列',
  );
});
