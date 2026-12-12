/**
 * BETE-22 / UI-03（spec §5.2 DetailDrawer）：
 *  桌面 480px + 标题/状态 Tag + 两列描述列表 + 底部（关闭 / 编辑）。
 *  SSR 服务器快照下媒体查询为桌面（false），故断言 480 宽。
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToString } from '../helpers/render.mjs';
import DetailDrawer from '@/components/DetailDrawer/DetailDrawer';
import StatusTag from '@/components/StatusTag/StatusTag';

const baseProps = {
  open: true,
  title: '用户详情：张三',
  items: [
    { label: '用户名', value: 'zhangsan' },
    { label: '邮箱', value: 'zhangsan@example.com' },
    { label: '角色', value: '管理员' },
    { label: '创建时间', value: '2026-01-02 10:00' },
  ],
  onClose: () => {},
};

test('打开时渲染标题、状态 Tag、描述条目与底部操作（桌面 480）', () => {
  const status = createElement(StatusTag, { tone: 'success' }, '启用');
  const html = renderToString(
    createElement(DetailDrawer, { ...baseProps, status, onEdit: () => {} }),
  );
  assert.ok(html.includes('用户详情：张三'), '标题缺失');
  assert.ok(html.includes('启用'), '状态 Tag 缺失');
  assert.ok(html.includes('zhangsan'), '条目值缺失');
  assert.ok(html.includes('用户名') && html.includes('创建时间'), '条目 label 缺失');
  assert.match(html, /ant-descriptions/, '应为 antd Descriptions');
  assert.ok(html.includes('480'), '桌面宽度 480 缺失');
  // 关闭先于编辑（次操作在前、主操作在后）
  const closeIndex = html.indexOf('关 闭') >= 0 ? html.indexOf('关 闭') : html.indexOf('关闭');
  const editIndex = html.indexOf('编 辑') >= 0 ? html.indexOf('编 辑') : html.indexOf('编辑');
  assert.ok(closeIndex !== -1 && editIndex !== -1, '关闭/编辑按钮缺失');
  assert.ok(closeIndex < editIndex, '关闭应在编辑之前渲染');
  assert.match(html, /ant-btn-primary/, '编辑应为 primary');
});

test('无 onEdit 时底部只有关闭', () => {
  const html = renderToString(createElement(DetailDrawer, baseProps));
  // antd 两字文案自动插空格：关闭 → 关 闭
  assert.ok(html.includes('关 闭') || html.includes('关闭'), '关闭按钮缺失');
  const editIndex = html.indexOf('编 辑') >= 0 ? html.indexOf('编 辑') : html.indexOf('编辑');
  assert.equal(editIndex, -1, '无 onEdit 不应渲染编辑');
});

test('关闭态不渲染内容', () => {
  const html = renderToString(createElement(DetailDrawer, { ...baseProps, open: false }));
  assert.ok(!html.includes('用户详情：张三'), '关闭态不应渲染标题');
  assert.ok(!html.includes('zhangsan'), '关闭态不应渲染条目');
});
