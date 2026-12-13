/**
 * BETE-22 / UI-03 AC-9：占位页面接入共享状态组件 + Shell 路由级错误隔离。
 *  - 每页唯一 h1（AC-8）；
 *  - UsersPage 加载骨架 / ProductsPage 错误态 / PlaygroundPage 加载态至少各一处；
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

test('ProductsPage：唯一 h1 + 错误态（人话标题 + 技术细节 + 重试）', () => {
  const html = renderToString(createElement(ProductsPage));
  assert.equal(countH1(html), 1, '应有且仅有一个 h1');
  assert.match(html, /role="alert"/, '错误态应有 role="alert"');
  assert.ok(html.includes('商品列表加载失败'), '错误态标题缺失');
  assert.ok(html.includes('GET /api/products'), '错误详情缺失');
  assert.ok(html.includes('重 试') || html.includes('重试'), '重试按钮缺失');
  assert.match(html, /ant-btn-primary/, '重试应为主按钮');
});

test('PlaygroundPage：唯一 h1 + 加载态（Skeleton + role=status）', () => {
  const html = renderToString(createElement(PlaygroundPage));
  assert.equal(countH1(html), 1, '应有且仅有一个 h1');
  assert.match(html, /role="status"/, '加载态应有 role="status"');
  assert.match(html, /ant-skeleton/, '应渲染 antd Skeleton');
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
