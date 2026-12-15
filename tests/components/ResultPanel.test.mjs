/**
 * BETE-23 / UI-07 AC-8：ResultPanel 组件测试（spec §5.2 深色结果面板）。
 *  - 标题 + 状态徽标（文字必现）+ 指标行（24/600 tabular）；
 *  - children 插槽与 emptyText 占位的优先级；
 *  - 指标桌面 4 列 / 窄屏 2×2、深色面板规格（源码级，SSR 不带 CSS 规则）。
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { URL } from 'node:url';
import { createElement } from 'react';
import { renderToString } from '../helpers/render.mjs';
import ResultPanel from '@/components/ResultPanel/ResultPanel';

const METRICS = [
  { label: '总耗时', value: '842ms' },
  { label: '平均耗时', value: '120ms' },
  { label: '成功率', value: '92%' },
  { label: '请求数', value: '12/12' },
];

function renderPanel(props) {
  return renderToString(createElement(ResultPanel, props));
}

test('AC-8: 标题 + 状态徽标（文字必现）+ 指标行 + children 插槽', () => {
  const html = renderPanel({
    title: '实验结果',
    status: { label: '已完成', tone: 'success' },
    metrics: METRICS,
    children: createElement('p', null, '时间线条目'),
  });
  assert.match(html, /<h2[^>]*>实验结果<\/h2>/, '结果区标题缺失');
  assert.ok(html.includes('已完成'), '状态徽标文字缺失（不以颜色为唯一提示）');
  assert.ok(html.includes('总耗时') && html.includes('842ms'), '指标缺失');
  assert.ok(html.includes('12/12'), '请求数指标缺失');
  assert.ok(html.includes('时间线条目'), 'children 插槽缺失');
  assert.match(html, /<section[^>]*aria-label="实验结果"/, '结果区应有可访问名称');
});

test('AC-8: 无 children/metrics 时显示 emptyText 占位', () => {
  const html = renderPanel({ emptyText: '点击运行开始实验' });
  assert.ok(html.includes('点击运行开始实验'), '空占位缺失');
  assert.ok(!html.includes('<dl'), '无指标时不应渲染指标区');
});

test('AC-8: children 优先于 emptyText；空 metrics 数组不渲染指标区', () => {
  const html = renderPanel({
    metrics: [],
    emptyText: '占位文案',
    children: createElement('p', null, '时间线内容'),
  });
  assert.ok(html.includes('时间线内容'), 'children 应渲染');
  assert.ok(!html.includes('占位文案'), '有 children 时不应显示空占位');
  assert.ok(!html.includes('<dl'), '空数组不应渲染指标区');
});

test('AC-8: 指标 4 列 / 窄屏 2×2 + 深色面板与 24/600 tabular（源码级）', () => {
  const less = readFileSync(
    new URL('../../src/components/ResultPanel/ResultPanel.module.less', import.meta.url),
    'utf8',
  );
  assert.match(less, /grid-template-columns:\s*repeat\(4,\s*minmax\(0, 1fr\)\)/, '桌面指标应 4 列');
  assert.match(
    less,
    /@media \(max-width: 767px\)[\s\S]*?repeat\(2,\s*minmax\(0, 1fr\)\)/,
    '窄屏指标应 2×2（线框）',
  );
  assert.match(less, /background:\s*var\(--panel-bg\)/, '应为深色面板底（--panel-bg）');
  assert.match(less, /border-radius:\s*var\(--radius-md\)/, '圆角应为 8px token');
  const value = less.match(/\.metricValue\s*\{[^}]*\}/)?.[0] ?? '';
  assert.match(value, /font-size:\s*var\(--font-size-xl\)/, '数值应为 24px（--font-size-xl）');
  assert.match(value, /font-weight:\s*600/, '数值字重应为 600');
  assert.match(value, /font-variant-numeric:\s*tabular-nums/, '数值应为等宽数字');
});
