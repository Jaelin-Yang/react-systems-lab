/**
 * BETE-22 / UI-03 AC-9：占位页面接入共享状态组件 + Shell 路由级错误隔离。
 *  - 每页唯一 h1（AC-8）；
 *  - UsersPage / ProductsPage 加载骨架至少各一处；
 *  - PlaygroundPage（UI-07 落地）为真实实验工作区首屏，分支见 playground.test.mjs；
 *  - ShellLayout 以 PageErrorBoundary 包裹 Outlet（行为见 PageErrorBoundary
 *    组件测试；此处以 mock 标记断言接线，SSR 不触发 error boundary）。
 */
import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { renderToString } from '../helpers/render.mjs';
import UsersPage from '@/features/users/UsersPage';
import ProductsPage from '@/features/products/ProductsPage';
import PlaygroundPage from '@/features/playground/PlaygroundPage';

function countH1(html) {
  return (html.match(/<h1[\s>]/g) ?? []).length;
}

test('UsersPage：唯一 h1 + 首屏骨架（role=status + 播报）', () => {
  // UI-05 落地后，占位空态由真实列表流程取代：SSR 首屏为表格骨架，
  // 就绪/空态/错误分支由 tests/integration/users.test.mjs 覆盖。
  const html = renderToString(createElement(UsersPage));
  assert.equal(countH1(html), 1, '应有且仅有一个 h1');
  assert.match(html, /role="status"/, '加载态应有 role="status"');
  assert.ok(html.includes('用户列表加载中'), '骨架播报缺失');
  assert.match(html, /ant-skeleton/, '应渲染 antd Skeleton');
  assert.match(html, /ant-btn-primary/, '新增用户应为主按钮');
});

test('ProductsPage：唯一 h1 + 首屏骨架（role=status + 播报）', () => {
  // UI-06 落地后，占位错误态由真实列表流程取代：SSR 首屏为列表骨架，
  // 就绪/空态/错误分支由 tests/integration/products.test.mjs 覆盖。
  const html = renderToString(createElement(ProductsPage));
  assert.equal(countH1(html), 1, '应有且仅有一个 h1');
  assert.match(html, /role="status"/, '加载态应有 role="status"');
  assert.ok(html.includes('商品列表加载中'), '骨架播报缺失');
  assert.match(html, /ant-skeleton/, '应渲染 antd Skeleton');
});

test('PlaygroundPage：唯一 h1 + 实验 Tabs + 空结果占位', () => {
  // UI-07 落地后，占位加载态由真实实验工作区取代：SSR 首屏为 7 个实验 Tab +
  // 空结果占位，运行/完成/失败等分支由 tests/integration/playground.test.mjs 覆盖。
  const html = renderToString(createElement(PlaygroundPage));
  assert.equal(countH1(html), 1, '应有且仅有一个 h1');
  assert.match(html, /role="status"/, '应有 role="status" 播报区');
  assert.equal((html.match(/role="tab"/g) ?? []).length, 7, '应有 7 个实验 Tab');
  assert.ok(html.includes('点击运行开始实验'), '空结果占位缺失');
});

test('ShellLayout：PageErrorBoundary 包裹 Outlet，路由内容渲染在 main 内', async () => {
  mock.module('@/components/PageErrorBoundary/PageErrorBoundary', {
    defaultExport: (props) =>
      createElement('div', { 'data-test': 'boundary-marker' }, props.children),
  });
  const { default: ShellLayout } = await import('@/app/layouts/ShellLayout');
  const html = renderToString(
    createElement(
      MemoryRouter,
      { initialEntries: ['/users'] },
      createElement(
        Routes,
        null,
        createElement(
          Route,
          { element: createElement(ShellLayout) },
          createElement(Route, { path: '/users', element: createElement(UsersPage) }),
        ),
      ),
    ),
  );
  assert.ok(html.includes('boundary-marker'), 'Outlet 未被 PageErrorBoundary 包裹');
  assert.ok(html.includes('用户列表加载中'), '路由内容未渲染');
  assert.ok(html.includes('id="main"'), '主内容区缺失');
  const markerIndex = html.indexOf('boundary-marker');
  const pageIndex = html.indexOf('用户列表加载中');
  assert.ok(markerIndex < pageIndex, '页面内容应在边界之内');
});
