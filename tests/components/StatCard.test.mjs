/**
 * BETE-23 / UI-04 AC-8：StatCard 组件测试（spec §5.2 统计卡）。
 *  - 40×40 语义图标块（复用 StatusTag 语义色 token，装饰性 aria-hidden）；
 *  - 三行结构：指标名 / 数值（30/600 tabular）/ TrendBadge；
 *  - trend 可选：无趋势时不渲染徽标；
 *  - 尺寸与字重为样式层事实，走源码级断言（SSR 不带 CSS 规则）。
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { URL } from 'node:url';
import { createElement } from 'react';
import { UserOutlined } from '@ant-design/icons';
import { renderToString } from '../helpers/render.mjs';
import StatCard from '@/components/StatCard/StatCard';

function renderCard(props) {
  return renderToString(
    createElement(StatCard, {
      icon: createElement(UserOutlined),
      ...props,
    }),
  );
}

test('AC-8: 渲染指标名、数值与 TrendBadge 趋势（▲ + 百分比）', () => {
  const html = renderCard({
    label: '用户数',
    value: '12,538',
    tone: 'info',
    trend: { direction: 'up', percent: '12.5%', tone: 'success' },
  });
  assert.ok(html.includes('用户数'), '指标名缺失');
  assert.ok(html.includes('12,538'), '数值缺失');
  assert.ok(html.includes('12.5%'), '趋势百分比缺失');
  assert.ok(html.includes('▲'), '趋势字形缺失');
  assert.ok(html.indexOf('用户数') < html.indexOf('12,538'), '指标名应在数值之前');
});

test('AC-8: 图标语义块使用语义色 token 且装饰性（aria-hidden）', () => {
  const html = renderCard({ label: '错误次数', value: '346', tone: 'error' });
  assert.ok(html.includes('var(--color-error)'), '缺少前景语义色 token');
  assert.ok(html.includes('var(--color-error-bg)'), '缺少浅底语义色 token');
  assert.match(html, /class="iconBlock"/, '图标块 class 缺失');
  assert.match(html, /<span class="iconBlock"[^>]*aria-hidden="true"/, '图标块应 aria-hidden');
});

test('AC-8: 无 trend 时不渲染趋势徽标', () => {
  const html = renderCard({ label: '商品数', value: '8,320', tone: 'success' });
  assert.ok(!html.includes('▲'), '不应渲染趋势字形');
  assert.ok(!html.includes('trendBadge'), '不应渲染 TrendBadge');
  assert.ok(html.includes('8,320'), '数值仍应渲染');
});

test('AC-8: 图标块 40×40 + 数值 30/600 tabular-nums（源码级）', () => {
  const less = readFileSync(
    new URL('../../src/components/StatCard/StatCard.module.less', import.meta.url),
    'utf8',
  );
  const iconBlock = less.match(/\.iconBlock\s*\{[^}]*\}/)?.[0] ?? '';
  assert.match(iconBlock, /width:\s*40px/, '图标块宽度应为 40px');
  assert.match(iconBlock, /height:\s*40px/, '图标块高度应为 40px');
  const value = less.match(/\.value\s*\{[^}]*\}/)?.[0] ?? '';
  assert.match(value, /font-size:\s*var\(--font-size-2xl\)/, '数值应为 30px（--font-size-2xl）');
  assert.match(value, /font-weight:\s*600/, '数值字重应为 600');
  assert.match(value, /font-variant-numeric:\s*tabular-nums/, '数值应为等宽数字');
  assert.match(less, /padding:\s*var\(--space-4\)/, '卡片内边距应为 16px');
  assert.match(less, /border-radius:\s*var\(--radius-md\)/, '卡片圆角应为 8px');
  assert.match(less, /box-shadow:\s*var\(--shadow-sm\)/, '卡片阴影应为 --shadow-sm');
});
