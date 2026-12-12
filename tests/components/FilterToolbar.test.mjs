/**
 * BETE-22 / UI-03（spec §5.2 FilterToolbar）：
 *  [控件…][搜索 primary][重置 text] ……（右）共 N 条；计数 aria-live。
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { Input } from 'antd';
import { renderToString } from '../helpers/render.mjs';
import FilterToolbar from '@/components/FilterToolbar/FilterToolbar';

function renderToolbar(props) {
  const children = createElement(Input, { key: 'q', placeholder: '输入用户名' });
  return renderToString(createElement(FilterToolbar, { children, ...props }));
}

test('控件 → 搜索(primary) → 重置(text) → 共 N 条 按序渲染', () => {
  const html = renderToolbar({ onSearch: () => {}, onReset: () => {}, total: 42 });
  const childIndex = html.indexOf('输入用户名');
  // antd 会给两字文案插空格：搜索 → 搜 索、重置 → 重 置
  const searchIndex = Math.max(html.indexOf('搜 索'), html.indexOf('搜索'));
  const resetIndex = Math.max(html.indexOf('重 置'), html.indexOf('重置'));
  const totalIndex = html.indexOf('共 42 条');
  assert.ok(childIndex !== -1, '筛选控件缺失');
  assert.ok(searchIndex !== -1 && resetIndex !== -1, '搜索/重置按钮缺失');
  assert.ok(totalIndex !== -1, '计数缺失');
  assert.ok(childIndex < searchIndex, '搜索按钮应在控件之后');
  assert.ok(searchIndex < resetIndex, '重置应在搜索之后');
  assert.ok(resetIndex < totalIndex, '计数应在最右（DOM 末尾）');
  assert.match(html, /ant-btn-primary/, '搜索应为 primary');
  assert.match(html, /aria-live="polite"/, '计数应实时播报');
});

test('不传 onSearch/onReset 时不渲染对应按钮', () => {
  const html = renderToolbar({ total: 7 });
  assert.ok(html.includes('输入用户名'));
  assert.ok(html.includes('共 7 条'));
  assert.ok(!html.includes('ant-btn'), '无回调不应渲染按钮');
});

test('不传 total 时不渲染计数区', () => {
  const html = renderToolbar({ onSearch: () => {} });
  assert.ok(!html.includes('共 '), '无 total 不应渲染计数');
});
