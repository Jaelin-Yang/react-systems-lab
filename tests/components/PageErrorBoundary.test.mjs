/**
 * BETE-22 / UI-03（T15 合并）：PageErrorBoundary。
 * 类组件无法走函数渲染路径，按白盒方式驱动：
 *  - 正常态 render() 原样返回 children；
 *  - getDerivedStateFromError 后 render() 走 ErrorState 兜底（含重试）；
 *  - handleReset 清空 error 后恢复 children；
 *  - 自定义 fallback 优先于默认兜底。
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToString } from '../helpers/render.mjs';
import PageErrorBoundary from '@/components/PageErrorBoundary/PageErrorBoundary';

function makeBoundary(props) {
  const boundary = new PageErrorBoundary(props);
  boundary.state = { error: null };
  return boundary;
}

test('T15: 正常态渲染 children', () => {
  const boundary = makeBoundary({ children: createElement('div', null, '正常内容') });
  const html = renderToString(boundary.render());
  assert.ok(html.includes('正常内容'));
  assert.ok(!html.includes('页面渲染失败'));
});

test('T15: 渲染抛错后兜底为 ErrorState（含重试与错误详情）', () => {
  const boundary = makeBoundary({ children: createElement('div', null, '正常内容') });
  boundary.state = PageErrorBoundary.getDerivedStateFromError(new Error('测试崩溃消息'));
  const html = renderToString(boundary.render());
  assert.ok(html.includes('页面渲染失败'), '兜底标题缺失');
  assert.ok(html.includes('测试崩溃消息'), '错误详情应展示原始消息');
  assert.ok(html.includes('重试'), '重试按钮缺失');
  assert.match(html, /ant-btn-primary/, '重试应为主按钮');
  assert.ok(!html.includes('正常内容'), '出错后不应再渲染 children');
});

test('T15: 重试（handleReset）清空错误并恢复 children', () => {
  const boundary = makeBoundary({ children: createElement('div', null, '正常内容') });
  boundary.state = PageErrorBoundary.getDerivedStateFromError(new Error('测试崩溃'));
  boundary.setState = (partial) => {
    boundary.state = { ...boundary.state, ...partial };
  };
  boundary.handleReset();
  assert.equal(boundary.state.error, null, '重试后 error 应被清空');
  const html = renderToString(boundary.render());
  assert.ok(html.includes('正常内容'));
});

test('T15: 自定义 fallback 优先于默认兜底', () => {
  const boundary = makeBoundary({
    children: createElement('div', null, '正常内容'),
    fallback: (error, reset) =>
      createElement('div', null, `自定义兜底:${error.message}:${typeof reset}`),
  });
  boundary.state = PageErrorBoundary.getDerivedStateFromError(new Error('自定义错误'));
  const html = renderToString(boundary.render());
  assert.ok(html.includes('自定义兜底:自定义错误:function'), '自定义 fallback 未生效');
  assert.ok(!html.includes('页面渲染失败'));
});
