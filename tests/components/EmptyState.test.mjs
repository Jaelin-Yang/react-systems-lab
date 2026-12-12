/**
 * BETE-22 / UI-03 AC-4：EmptyState 必须给出原因说明与下一步操作。
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { Button } from 'antd';
import { renderToString } from '../helpers/render.mjs';
import EmptyState from '@/components/EmptyState/EmptyState';

test('AC-4: 渲染标题、原因说明与下一步主操作', () => {
  const action = createElement(Button, { key: 'create', type: 'primary' }, '新建用户');
  const html = renderToString(
    createElement(EmptyState, {
      title: '暂无用户',
      reason: '还没有任何用户，点击下方按钮创建第一个用户。',
      action,
    }),
  );
  assert.ok(html.includes('暂无用户'), '标题缺失');
  assert.ok(html.includes('还没有任何用户，点击下方按钮创建第一个用户。'), '原因说明缺失');
  assert.ok(html.includes('新建用户'), '下一步操作缺失');
  assert.match(html, /ant-btn-primary/, '下一步应为主按钮');
});

test('AC-4: 无原因/操作时不渲染空节点', () => {
  const html = renderToString(createElement(EmptyState, { title: '暂无数据' }));
  assert.ok(html.includes('暂无数据'));
  assert.ok(!html.includes('ant-btn'), '无 action 不应渲染按钮');
});

test('AC-4: 默认图标为 InboxOutlined 且装饰性隐藏', () => {
  const html = renderToString(createElement(EmptyState, { title: '空' }));
  assert.match(html, /aria-hidden="true"/);
  assert.match(html, /anticon-inbox/, '缺省应为 InboxOutlined');
});

test('AC-4: 标题不使用 h1（保持页面唯一 h1，见 AC-8）', () => {
  const html = renderToString(createElement(EmptyState, { title: '空态标题' }));
  const h1Count = (html.match(/<h1[\s>]/g) || []).length;
  assert.equal(h1Count, 0, `EmptyState 不应产生 h1，实际 ${h1Count}`);
});
