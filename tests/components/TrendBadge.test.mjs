/**
 * BETE-23 / UI-04 AC-8：TrendBadge 组件测试（spec §5.2 趋势徽标）。
 *  - ▲/▼ 字形 + 百分比文字恒在（spec §6：不以颜色作唯一提示）；
 *  - 语义色 class 由 tone 决定（success / error / default）；
 *  - 读屏可感知方向（sr-only 方向词，装饰字形 aria-hidden）；
 *  - 12px 等宽刻度（源码级断言，SSR 不带 CSS 规则）。
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { URL } from 'node:url';
import { createElement } from 'react';
import { renderToString } from '../helpers/render.mjs';
import TrendBadge from '@/components/TrendBadge/TrendBadge';

function renderBadge(props) {
  return renderToString(createElement(TrendBadge, props));
}

test('AC-8: 上升渲染 ▲ + 百分比，下降渲染 ▼', () => {
  const up = renderBadge({ direction: 'up', percent: '12.5%', tone: 'success' });
  assert.ok(up.includes('▲'), '上升缺少 ▲ 字形');
  assert.ok(up.includes('12.5%'), '上升缺少百分比文字');

  const down = renderBadge({ direction: 'down', percent: '2.4%', tone: 'error' });
  assert.ok(down.includes('▼'), '下降缺少 ▼ 字形');
  assert.ok(down.includes('2.4%'), '下降缺少百分比文字');
});

test('AC-8: 方向字形 aria-hidden + sr-only 方向词（非颜色提示）', () => {
  const html = renderBadge({ direction: 'up', percent: '3.1%', tone: 'success' });
  assert.match(html, /<span aria-hidden="true">▲<\/span>/, '字形应为装饰性（aria-hidden）');
  assert.ok(html.includes('上升'), '缺少读屏方向词「上升」');
  assert.match(html, /class="srOnly"/, 'sr-only class 缺失');

  const down = renderBadge({ direction: 'down', percent: '0.8%', tone: 'error' });
  assert.ok(down.includes('下降'), '下降缺少读屏方向词「下降」');
});

test('AC-8: tone 决定语义色 class（success / error / default）', () => {
  for (const tone of ['success', 'error', 'default']) {
    const html = renderBadge({ direction: 'up', percent: '1%', tone });
    assert.ok(html.includes(`class="trendBadge ${tone}"`), `${tone} 语义 class 缺失：${html}`);
  }
});

test('AC-8: 样式映射 12px 刻度与语义色 token（源码级）', () => {
  const less = readFileSync(
    new URL('../../src/components/TrendBadge/TrendBadge.module.less', import.meta.url),
    'utf8',
  );
  assert.match(less, /\.success\s*\{[^}]*--color-success/, 'success 应映射 --color-success');
  assert.match(less, /\.error\s*\{[^}]*--color-error/, 'error 应映射 --color-error');
  assert.match(less, /\.default\s*\{[^}]*--color-default/, 'default 应映射 --color-default');
  assert.match(less, /font-size:\s*var\(--font-size-xs\)/, '徽标应为 12px（--font-size-xs）');
});
