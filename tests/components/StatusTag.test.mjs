/**
 * BETE-22 / UI-03 AC-6：StatusTag 颜色按 spec §2.2 映射，文案恒在。
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { URL } from 'node:url';
import { createElement } from 'react';
import { renderToString } from '../helpers/render.mjs';
import StatusTag from '@/components/StatusTag/StatusTag';

test('AC-6: 五个语义色映射到 §2.2 对应 token', () => {
  const cases = [
    ['success', '--color-success', '--color-success-bg'],
    ['warning', '--color-warning', '--color-warning-bg'],
    ['error', '--color-error', '--color-error-bg'],
    ['info', '--color-info', '--color-info-bg'],
    ['default', '--color-default', '--color-default-bg'],
  ];
  for (const [tone, fg, bg] of cases) {
    const html = renderToString(createElement(StatusTag, { tone }, '示例状态'));
    assert.ok(html.includes(fg), `${tone} 缺少前景色 ${fg}`);
    assert.ok(html.includes(bg), `${tone} 缺少底色 ${bg}`);
  }
});

test('AC-6: 标签始终渲染文案与圆点（不依赖颜色单独传达状态）', () => {
  const html = renderToString(createElement(StatusTag, { tone: 'error' }, '已下架'));
  assert.ok(html.includes('已下架'), '文案缺失');
  assert.match(html, /aria-hidden="true"/, '圆点应为装饰性（aria-hidden）');
  assert.match(html, /class="dot"/, '圆点 class 缺失');
});

test('AC-6: 圆点底色取 currentColor（源码级断言，SSR 不带 CSS 规则）', () => {
  const less = readFileSync(
    new URL('../../src/components/StatusTag/StatusTag.module.less', import.meta.url),
    'utf8',
  );
  assert.match(less, /\.dot\s*\{[^}]*background:\s*currentColor/, '圆点应为 currentColor');
});
