/**
 * BETE-27 T12（AC-1 / AC-6）：应用 Provider 组合。
 *  - QueryClientProvider 挂载：SSR 渲染 AppProviders + 调用 useProductsQuery 的探针路由，
 *    无 QueryClient 时 React Query 会直接抛错，能渲染即断言挂载成功；
 *  - Provider 顺序与职责：AppProviders 源码 JSX 顺序断言（注释同文件）；
 *  - main.tsx 仅组合：源码断言不再出现 Provider / MSW 初始化；
 *  - dev MSW 开关行为不变：initMsw 只在 DEV 发起，startMock 的
 *    VITE_ENABLE_MSW=false 关闭分支保留；
 *  - 启动失败清晰报错：StartupErrorBoundary 白盒驱动（同 PageErrorBoundary 手法）。
 */
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { URL } from 'node:url';
import { createElement } from 'react';
import { createMemoryRouter } from 'react-router';
import { renderToString } from '../helpers/render.mjs';
import AppProviders from '@/app/providers/AppProviders';
import StartupErrorBoundary from '@/app/providers/StartupErrorBoundary';
import { appQueryClient } from '@/api/queryClient';
import { useProductsQuery } from '@/features/products/hooks/queries';

// createMemoryRouter 初始化要挂 popstate 监听；node 全局无 addEventListener（render.mjs 的
// window 即 globalThis），补最小桩即可（SSR 渲染不派发任何事件）。
if (typeof globalThis.addEventListener !== 'function') {
  globalThis.addEventListener = () => {};
  globalThis.removeEventListener = () => {};
}

// SSR 渲染会创建 Query 并挂 gcTime（5min）定时器，拖住 node 事件循环不退出；
// 全部用例跑完 clear() 取消（同 queries.test.mjs 的 client.clear() 手法）。
after(() => {
  appQueryClient.clear();
});

function readSrc(relative) {
  return readFileSync(new URL(`../../src/${relative}`, import.meta.url), 'utf8');
}

/** 查询探针：在 AppProviders 树内调用 T10 的 products query hooks（AC-1）。 */
function QueryProbe() {
  const result = useProductsQuery({});
  return createElement('div', { 'data-probe': 'query' }, `pending:${String(result.isPending)}`);
}

test('AC-1: AppProviders 树内 useProductsQuery 可调用（QueryClientProvider 已挂载）', () => {
  const router = createMemoryRouter([{ path: '/', element: createElement(QueryProbe) }]);
  const html = renderToString(createElement(AppProviders, { router }));
  assert.match(html, /data-probe="query"/, '探针路由未渲染（RouterProvider 未接线）');
  assert.ok(html.includes('pending:true'), 'SSR 下 useQuery 应处于 pending 且不抛错');
  assert.ok(!html.includes('No QueryClient'), '缺少 QueryClientProvider');
});

test('AC-1: Provider 顺序 Config → Query → 错误边界 → Router（源码 JSX 顺序）', () => {
  const source = readSrc('app/providers/AppProviders.tsx');
  const order = [
    source.indexOf('<ConfigProvider'),
    source.indexOf('<QueryClientProvider'),
    source.indexOf('<StartupErrorBoundary'),
    source.indexOf('<RouterProvider'),
  ];
  assert.ok(
    order.every((index) => index >= 0),
    '四个 Provider 标签缺一',
  );
  assert.deepEqual(
    order,
    [...order].sort((a, b) => a - b),
    'Provider 嵌套顺序不符',
  );
  // 职责注释与实现同文件（顺序理由可追溯）。
  assert.ok(source.includes('ConfigProvider —— antd 主题'), '缺少顺序/职责注释');
});

test('AC-1: main.tsx 仅组合 — 不再自建 Provider / MSW 初始化（源码断言）', () => {
  const main = readSrc('main.tsx');
  assert.ok(main.includes('AppProviders'), 'main 应组合 AppProviders');
  assert.ok(!main.includes('ConfigProvider'), 'main 不应再直接挂 ConfigProvider');
  assert.ok(!main.includes('QueryClientProvider'), 'main 不应再直接挂 QueryClientProvider');
  assert.ok(!main.includes('mocks/start'), 'MSW 初始化应移入 providers 封装');
});

test('AC-1: dev MSW 开关行为不变 — DEV 才发起，VITE_ENABLE_MSW=false 关闭分支保留', () => {
  const initMsw = readSrc('app/providers/initMsw.ts');
  assert.ok(initMsw.includes('import.meta.env?.DEV'), '应仅在 DEV 发起');
  assert.ok(initMsw.includes('@/mocks/start'), '应懒加载 mocks/start');
  const startMock = readSrc('mocks/start.ts');
  assert.ok(
    startMock.includes("import.meta.env?.VITE_ENABLE_MSW === 'false'"),
    'startMock 的显式关闭分支不应改变',
  );
});

test('BETE-28 QA Bug②：首拉前等 MSW 就绪 — mswReady 放行链路（源码 + 非 dev 即放行）', async () => {
  const initMsw = readSrc('app/providers/initMsw.ts');
  assert.ok(initMsw.includes("from '@/api/mswGate'"), 'initMsw 应导入门闩 releaseMswReady');
  assert.ok(
    initMsw.includes('.finally(') && initMsw.includes('releaseMswReady()'),
    'startMock 完成（含失败兜底）后应经 finally 放行门闩',
  );
  const client = readSrc('api/client.ts');
  assert.ok(client.includes('await mswReady'), 'request() 首拉前应 await mswReady');
  assert.ok(client.includes("from './mswGate'"), 'client 应导入门闩');
  // node（tsx-loader 不注入 import.meta.env → DEV 为假）门闩模块求值即放行：
  // 若非如此，node 侧所有 request() 会挂死 —— 此处 await 即行为断言。
  const { mswReady } = await import('@/api/mswGate');
  await mswReady;
});

test('AC-1: 启动失败清晰报错 — StartupErrorBoundary 白盒兜底', () => {
  const boundary = new StartupErrorBoundary({
    children: createElement('div', null, '正常启动'),
  });
  boundary.state = { error: null };
  const okHtml = renderToString(boundary.render());
  assert.ok(okHtml.includes('正常启动'), '正常态应渲染 children');

  boundary.state = StartupErrorBoundary.getDerivedStateFromError(new Error('启动崩溃消息'));
  const errorHtml = renderToString(boundary.render());
  assert.ok(errorHtml.includes('应用启动失败'), '兜底标题缺失');
  assert.ok(errorHtml.includes('启动崩溃消息'), '错误详情应展示原始消息');
  assert.ok(errorHtml.includes('重试'), '重试入口缺失');
  assert.ok(!errorHtml.includes('正常启动'), '出错后不应再渲染 children');
});
