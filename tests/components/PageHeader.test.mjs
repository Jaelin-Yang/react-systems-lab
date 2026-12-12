/**
 * BETE-22 / UI-03 AC-8：PageHeader（UI-02 已实现，此处补组件测试，不重写组件）。
 *  - 标题渲染为页面唯一 h1；
 *  - 主操作按钮在次操作之前（actions 顺序原样保留）。
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement, Fragment } from 'react';
import { Button } from 'antd';
import { renderToString } from '../helpers/render.mjs';
import PageHeader from '@/components/PageHeader/PageHeader';

function renderHeader(props) {
  return renderToString(createElement(PageHeader, props));
}

test('AC-8: 标题渲染为唯一 h1', () => {
  const html = renderHeader({ title: '用户管理' });
  const h1Count = (html.match(/<h1[\s>]/g) || []).length;
  assert.equal(h1Count, 1, `h1 数量应为 1，实际 ${h1Count}：${html}`);
  assert.match(html, /<h1[^>]*>用户管理<\/h1>/);
});

test('AC-8: 描述渲染为带 title 属性的 p（完整文本可读）', () => {
  const description = '管理站点用户的启用、禁用与角色分配';
  const html = renderHeader({ title: '用户管理', description });
  const pCount = (html.match(/<p[\s>]/g) || []).length;
  assert.equal(pCount, 1);
  assert.ok(html.includes(`title="${description}"`), 'p 应带 title 提供完整描述');
  assert.ok(html.includes(description));
});

test('AC-8: 主操作按钮渲染在次操作之前', () => {
  // antd Button 会给恰好两个汉字的文案自动插空格，故用四字标签
  const actions = createElement(
    Fragment,
    null,
    createElement(Button, { key: 'create', type: 'primary' }, '新建用户'),
    createElement(Button, { key: 'edit' }, '编辑详情'),
  );
  const html = renderHeader({ title: '用户管理', actions });
  const primaryIndex = html.indexOf('新建用户');
  const secondaryIndex = html.indexOf('编辑详情');
  assert.ok(primaryIndex !== -1, '主操作按钮缺失');
  assert.ok(secondaryIndex !== -1, '次操作按钮缺失');
  assert.ok(primaryIndex < secondaryIndex, '主操作应在次操作之前渲染');
});

test('AC-8: 无描述与操作时不渲染多余节点', () => {
  const html = renderHeader({ title: 'Dashboard' });
  assert.ok(!html.includes('<p'), '不应渲染描述 p');
  assert.ok(!html.includes('actions'), '不应渲染操作区');
});
