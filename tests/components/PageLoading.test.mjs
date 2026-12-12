/**
 * BETE-22 / UI-03 AC-5（加载态部分）：PageLoading。
 *  - page 变体 = 首屏 Skeleton 区块（spec §5.2）；
 *  - inline 变体 = 局部 Spin，不整页闪烁；
 *  - 两者均带 role="status"。
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToString } from '../helpers/render.mjs';
import PageLoading from '@/components/PageLoading/PageLoading';

test('AC-5: page 变体渲染 Skeleton 区块与 role=status', () => {
  const html = renderToString(createElement(PageLoading));
  assert.match(html, /role="status"/);
  assert.match(html, /ant-skeleton/, '应渲染 antd Skeleton');
  assert.ok(html.includes('页面加载中'), '默认加载文案缺失');
});

test('AC-5: inline 变体渲染 Spin 且不渲染 Skeleton', () => {
  const html = renderToString(createElement(PageLoading, { variant: 'inline', label: '刷新中' }));
  assert.match(html, /role="status"/);
  assert.match(html, /ant-spin/, '应渲染 antd Spin');
  assert.ok(!html.includes('ant-skeleton'), 'inline 不应渲染 Skeleton');
  assert.ok(html.includes('刷新中'), '自定义 label 缺失');
});

test('AC-5: 自定义 label 同时进入无障碍名', () => {
  const html = renderToString(createElement(PageLoading, { label: '正在加载用户列表' }));
  assert.ok(html.includes('aria-label="正在加载用户列表"'));
  assert.ok(html.includes('正在加载用户列表'));
});
