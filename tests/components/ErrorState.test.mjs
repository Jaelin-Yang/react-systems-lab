/**
 * BETE-22 / UI-03 AC-5：ErrorState 重试入口恒在 + 可折叠错误上下文（spec §5.2）。
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToString } from '../helpers/render.mjs';
import ErrorState from '@/components/ErrorState/ErrorState';

test('AC-5: 重试按钮恒在且为 primary（必填 onRetry）', () => {
  const html = renderToString(createElement(ErrorState, { title: '加载失败', onRetry: () => {} }));
  assert.match(html, /role="alert"/);
  assert.match(html, /ant-btn-primary/, '重试应为主按钮');
  // antd 会给恰好两字文案自动插空格（重试 → 重 试），故按可含空格匹配
  assert.match(html, /重\s?试/, '重试文案缺失');
});

test('AC-5: 错误说明与可折叠上下文', () => {
  const html = renderToString(
    createElement(ErrorState, {
      title: '商品列表加载失败',
      description: '演示数据服务暂不可用。',
      detail: 'GET /api/products → 500',
      onRetry: () => {},
    }),
  );
  assert.ok(html.includes('演示数据服务暂不可用。'), '错误说明缺失');
  assert.match(html, /<details[\s>]/, '应渲染可折叠上下文');
  assert.ok(html.includes('错误详情'), '折叠摘要缺失');
  assert.ok(html.includes('GET /api/products → 500'), '技术细节缺失');
});

test('AC-5: 无 detail 时不渲染 details 块', () => {
  const html = renderToString(createElement(ErrorState, { title: '出错了', onRetry: () => {} }));
  assert.ok(!html.includes('<details'), '无 detail 不应渲染 details');
  assert.ok(html.includes('出错了'));
});
