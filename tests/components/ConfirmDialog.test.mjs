/**
 * BETE-22 / UI-03 AC-7：ConfirmDialog。
 *  - 默认焦点在取消（cancelButtonProps.autoFocus，白盒断言 + DOM 顺序）；
 *  - 提交中确认 loading、关闭入口禁用；
 *  - 失败不关框、错误以 role="alert" 展示。
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToString } from '../helpers/render.mjs';
import ConfirmDialog from '@/components/ConfirmDialog/ConfirmDialog';

const baseProps = {
  open: true,
  title: '删除用户「张三」',
  onConfirm: () => {},
  onCancel: () => {},
};

test('AC-7: 默认焦点在取消（cancelButtonProps.autoFocus）', () => {
  // 白盒：直接调用组件函数读取传给 Modal 的 props（SSR 无法观察 autoFocus）
  const modal = ConfirmDialog(baseProps);
  assert.equal(modal.props.cancelButtonProps.autoFocus, true, '取消按钮应 autoFocus');
  // DOM 顺序：取消先于确认渲染（焦点/Tab 序也以取消优先）
  const html = renderToString(createElement(ConfirmDialog, baseProps));
  const cancelIndex = html.indexOf('取 消') >= 0 ? html.indexOf('取 消') : html.indexOf('取消');
  const okIndex = html.indexOf('确 认') >= 0 ? html.indexOf('确 认') : html.indexOf('确认');
  assert.ok(cancelIndex !== -1 && okIndex !== -1, '取消/确认按钮缺失');
  assert.ok(cancelIndex < okIndex, '取消应在确认之前渲染');
});

test('AC-7: 提交中确认 loading 且关闭入口禁用', () => {
  const props = { ...baseProps, submitting: true };
  const modal = ConfirmDialog(props);
  assert.equal(modal.props.confirmLoading, true, 'confirmLoading 未生效');
  assert.equal(modal.props.closable.disabled, true, '关闭 × 应禁用');
  assert.equal(modal.props.mask.closable, false, '遮罩点击应禁用');
  assert.equal(modal.props.keyboard, false, 'ESC 应禁用');

  const html = renderToString(createElement(ConfirmDialog, props));
  assert.match(html, /ant-btn-loading/, '确认按钮应为 loading 态');
  assert.match(
    html,
    /<button[^>]*class="ant-modal-close[^"]*"[^>]*disabled|<button[^>]*disabled[^>]*class="ant-modal-close/,
    '关闭按钮应带 disabled',
  );
});

test('AC-7: 失败错误在框内以 role=alert 展示且保持打开', () => {
  const props = { ...baseProps, error: '删除失败：网络异常' };
  const html = renderToString(createElement(ConfirmDialog, props));
  assert.match(html, /role="alert"/, '错误应为 alert');
  assert.ok(html.includes('删除失败：网络异常'), '错误文案缺失');
  assert.ok(html.includes('删除用户「张三」'), '标题（含对象名）缺失');
});

test('AC-7: 危险操作确认按钮标红；未打开时不渲染', () => {
  const dangerHtml = renderToString(createElement(ConfirmDialog, { ...baseProps, danger: true }));
  assert.match(dangerHtml, /ant-btn-dangerous/, 'danger 确认按钮应标红');

  const closedHtml = renderToString(createElement(ConfirmDialog, { ...baseProps, open: false }));
  assert.ok(!closedHtml.includes('删除用户「张三」'), '关闭态不应渲染内容');
});
