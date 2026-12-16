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
import { QueryClientProvider } from '@tanstack/react-query';
import { renderToString } from '../helpers/render.mjs';
import { createQueryClient } from '@/api/queryClient';
import UsersPage from '@/features/users/UsersPage';
import ProductsPage from '@/features/products/ProductsPage';
import PlaygroundPage from '@/features/playground/PlaygroundPage';

function countH1(html) {
  return (html.match(/<h1[\s>]/g) ?? []).length;
}

test('UsersPage：唯一 h1 + 首屏骨架（role=status + 播报）', () => {
  // T18 接线后 SSR 需 QueryClientProvider（useQuery 依赖 QueryClient context）；
  // Query 挂起即骨架 —— SSR 不跑 effect，首屏无缓存必为 loading。
  // finally clear()：gcTime=5min 定时器会挂住 node --test 进程（同 dashboard.test.mjs）。
  const client = createQueryClient();
  try {
    const html = renderToString(
      createElement(QueryClientProvider, { client }, createElement(UsersPage)),
    );
    assert.equal(countH1(html), 1, '应有且仅有一个 h1');
    assert.match(html, /role="status"/, '加载态应有 role="status"');
    assert.ok(html.includes('用户列表加载中'), '骨架播报缺失');
    assert.match(html, /ant-skeleton/, '应渲染 antd Skeleton');
    assert.match(html, /ant-btn-primary/, '新增用户应为主按钮');
  } finally {
    client.clear();
  }
});

test('ProductsPage：唯一 h1 + 首屏骨架（role=status + 播报）', () => {
  // T19 接线：useQuery 依赖 QueryClient context，SSR 需 Provider；
  // Query 挂起即骨架。finally clear()：gcTime 定时器挂住 node --test（同上）。
  const client = createQueryClient();
  try {
    const html = renderToString(
      createElement(QueryClientProvider, { client }, createElement(ProductsPage)),
    );
    assert.equal(countH1(html), 1, '应有且仅有一个 h1');
    assert.match(html, /role="status"/, '加载态应有 role="status"');
    assert.ok(html.includes('商品列表加载中'), '骨架播报缺失');
    assert.match(html, /ant-skeleton/, '应渲染 antd Skeleton');
  } finally {
    client.clear();
  }
});

test('PlaygroundPage：唯一 h1 + 实验 Tabs + 空结果占位', () => {
  // UI-07 落地后，占位加载态由真实实验工作区取代：SSR 首屏为 8 个实验 Tab
  //（T11 新增失败分类）+ 空结果占位，运行/完成/失败等分支由 playground.test.mjs 覆盖。
  const html = renderToString(createElement(PlaygroundPage));
  assert.equal(countH1(html), 1, '应有且仅有一个 h1');
  assert.match(html, /role="status"/, '应有 role="status" 播报区');
  assert.equal((html.match(/role="tab"/g) ?? []).length, 8, '应有 8 个实验 Tab');
  assert.ok(html.includes('点击运行开始实验'), '空结果占位缺失');
});

test('ShellLayout：PageErrorBoundary 包裹 Outlet，路由内容渲染在 main 内', async () => {
  mock.module('@/components/PageErrorBoundary/PageErrorBoundary', {
    defaultExport: (props) =>
      createElement('div', { 'data-test': 'boundary-marker' }, props.children),
  });
  const { default: ShellLayout } = await import('@/app/layouts/ShellLayout');
  // T18 接线：UsersPage 内 useQuery 依赖 QueryClient context，SSR 同样需要 Provider；
  // finally clear() 防 gcTime 定时器挂住测试进程（同 dashboard.test.mjs AC-1）。
  const client = createQueryClient();
  try {
    const html = renderToString(
      createElement(
        QueryClientProvider,
        { client },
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
      ),
    );
    assert.ok(html.includes('boundary-marker'), 'Outlet 未被 PageErrorBoundary 包裹');
    assert.ok(html.includes('用户列表加载中'), '路由内容未渲染');
    assert.ok(html.includes('id="main"'), '主内容区缺失');
    const markerIndex = html.indexOf('boundary-marker');
    const pageIndex = html.indexOf('用户列表加载中');
    assert.ok(markerIndex < pageIndex, '页面内容应在边界之内');
  } finally {
    client.clear();
  }
});
