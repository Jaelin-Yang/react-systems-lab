/**
 * BETE-26 / T10 QueryClient 策略与 Query Key 约定（AC-3 / AC-5 / 裁定 3）。
 *  - AC-3：staleTime/gcTime/retry/retryDelay 显式配置（值与判定函数可断言，
 *    各值理由见 src/api/queryClient.ts 注释）；
 *  - 裁定 3：401 不重试 —— 单元判定 + 集成（网络只打一次）；
 *  - AC-5：搜索/分页/筛选参数整体进 Query Key，不同参数缓存条目隔离。
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { http, HttpResponse } from 'msw';
import { apiClient } from '@/api/client';
import { ApiError } from '@/api/errors';
import { resetInterceptorState, setUnauthorizedHandler } from '@/api/interceptors';
import { getProducts } from '@/api/products';
import {
  createQueryClient,
  QUERY_GC_TIME,
  QUERY_MAX_RETRY,
  QUERY_STALE_TIME,
  retryDelayQuery,
  shouldRetryQuery,
} from '@/api/queryClient';
import { productKeys } from '@/api/queryKeys';
import { PRODUCTS_PATH } from '@/mocks/handlers/products';
import { createMockServer } from '@/mocks/server';

// node 下 axios 需要绝对地址（与 client.test.mjs 同惯例）
apiClient.defaults.baseURL = 'http://localhost';

test('AC-3：QueryClient 默认策略显式配置 —— staleTime/gcTime/retry/retryDelay 均为显式值', () => {
  const client = createQueryClient();
  const queries = client.getDefaultOptions().queries;
  const mutations = client.getDefaultOptions().mutations;

  assert.equal(queries.staleTime, QUERY_STALE_TIME, 'staleTime 必须显式配置');
  assert.equal(QUERY_STALE_TIME, 30_000, 'staleTime=30s（非强实时 + invalidate 保证新鲜度）');
  assert.equal(queries.gcTime, QUERY_GC_TIME, 'gcTime 必须显式配置');
  assert.equal(QUERY_GC_TIME, 5 * 60_000, 'gcTime=5min（回切即时渲染且内存有界）');
  assert.equal(typeof queries.retry, 'function', 'retry 必须是显式判定函数（非库默认盲试 3 次）');
  assert.equal(typeof queries.retryDelay, 'function', 'retryDelay 必须显式（指数退避有上界）');
  assert.equal(mutations.retry, false, '变更默认不重试（非幂等）');
});

test('裁定 3：401 不重试；按 ApiError 分型 —— 4xx/business/cancel/token 否，5xx/network/timeout 是', () => {
  const httpErr = (status) => new ApiError({ kind: 'http', status, message: `http ${status}` });

  // 裁定 3：401 绝不重试（不放大并发 401）
  assert.equal(shouldRetryQuery(0, httpErr(401)), false, '401 必须不重试');
  // 其余 4xx：确定性失败
  assert.equal(shouldRetryQuery(0, httpErr(404)), false, '404 不重试');
  assert.equal(shouldRetryQuery(0, httpErr(400)), false, '400 不重试');
  // 5xx：瞬时故障，重试
  assert.equal(shouldRetryQuery(0, httpErr(500)), true, '500 重试');
  assert.equal(shouldRetryQuery(0, httpErr(503)), true, '503 重试');
  // 分型边界
  assert.equal(shouldRetryQuery(0, new ApiError({ kind: 'business', message: 'rejected' })), false);
  assert.equal(shouldRetryQuery(0, new ApiError({ kind: 'cancel', message: 'canceled' })), false);
  assert.equal(shouldRetryQuery(0, new ApiError({ kind: 'token', message: 'no token' })), false);
  assert.equal(shouldRetryQuery(0, new ApiError({ kind: 'network', message: 'offline' })), true);
  assert.equal(shouldRetryQuery(0, new ApiError({ kind: 'timeout', message: 'slow' })), true);
  // 上限后停止；来源不明不盲目重试
  assert.equal(
    shouldRetryQuery(QUERY_MAX_RETRY, httpErr(500)),
    false,
    `达到 ${QUERY_MAX_RETRY} 次上限后停止`,
  );
  assert.equal(shouldRetryQuery(0, new Error('unknown')), false, '非 ApiError 不重试');
  // 退避：指数增长、封顶
  assert.equal(retryDelayQuery(0), 1000);
  assert.ok(retryDelayQuery(1) > retryDelayQuery(0), '退避应递增');
  assert.ok(retryDelayQuery(10) <= 8_000, '退避必须有上界');
});

test('裁定 3（集成）：401 端点只打一次网络且触发状态钩子；500 按策略重试至 3 次', async () => {
  const server = createMockServer('success');
  server.listen({ onUnhandledFrame: 'bypass' });
  let mode = '401';
  let hits = 0;
  let unauthorizedFired = 0;
  setUnauthorizedHandler(() => {
    unauthorizedFired += 1;
  });
  server.use(
    http.get(`*${PRODUCTS_PATH}`, () => {
      hits += 1;
      if (mode === '401') {
        return HttpResponse.json(
          { code: 'UNAUTHORIZED', message: 'token expired', data: null },
          { status: 401 },
        );
      }
      return HttpResponse.json(
        { code: 'MOCK_INTERNAL_ERROR', message: 'boom', data: null },
        { status: 500 },
      );
    }),
  );

  // retryDelay=0 只为测试提速，retry 判定仍用默认策略
  const client = createQueryClient({ defaultOptions: { queries: { retryDelay: () => 0 } } });
  try {
    await assert.rejects(
      () => client.fetchQuery({ queryKey: ['probe', '401'], queryFn: () => getProducts() }),
      (err) => {
        assert.ok(err instanceof ApiError, '错误必须归一为 ApiError');
        assert.equal(err.kind, 'http');
        assert.equal(err.status, 401);
        return true;
      },
    );
    assert.equal(hits, 1, '401 不得重试 —— 网络只打一次（裁定 3）');
    assert.equal(unauthorizedFired, 1, '401 状态钩子触发一次');

    mode = '500';
    hits = 0;
    await assert.rejects(
      () => client.fetchQuery({ queryKey: ['probe', '500'], queryFn: () => getProducts() }),
      (err) => {
        assert.ok(err instanceof ApiError);
        assert.equal(err.status, 500);
        return true;
      },
    );
    assert.equal(hits, 1 + QUERY_MAX_RETRY, '5xx 按策略重试 2 次（共 3 次尝试）');
  } finally {
    // clear() 触发 query.destroy() → 取消 gcTime 定时器，否则残留 5min 句柄拖住进程退出
    client.clear();
    server.close();
    resetInterceptorState();
  }
});

test('AC-5：搜索/分页/筛选参数进 Query Key —— 不同参数不同缓存条目，互不串写', async () => {
  const server = createMockServer('success');
  server.listen({ onUnhandledFrame: 'bypass' });
  const client = createQueryClient();
  try {
    const paramsA = { q: '耳机', page: 1, pageSize: 5 };
    const paramsB = { q: '咖啡', page: 1, pageSize: 5 };
    const paramsC = { page: 2, pageSize: 5 };

    const a = await client.fetchQuery({
      queryKey: productKeys.list(paramsA),
      queryFn: () => getProducts(paramsA),
    });
    const b = await client.fetchQuery({
      queryKey: productKeys.list(paramsB),
      queryFn: () => getProducts(paramsB),
    });
    const c = await client.fetchQuery({
      queryKey: productKeys.list(paramsC),
      queryFn: () => getProducts(paramsC),
    });

    // 端点真实按参数过滤/分页（否则 Key 隔离断言会空转）
    assert.ok(a.items.length > 0 && b.items.length > 0, '两个搜索词都应有结果');
    assert.notDeepEqual(a.items, b.items, '不同搜索词结果必须不同');
    assert.notDeepEqual(a.items, c.items, '不同页码切片必须不同');
    assert.equal(c.page, 2);

    // 各参数组合的缓存条目原样保留（互不覆盖）
    assert.deepEqual(client.getQueryData(productKeys.list(paramsA)), a, 'A 参数缓存被串写');
    assert.deepEqual(client.getQueryData(productKeys.list(paramsB)), b, 'B 参数缓存被串写');
    assert.deepEqual(client.getQueryData(productKeys.list(paramsC)), c, 'C 参数缓存被串写');

    const listEntries = client
      .getQueryCache()
      .getAll()
      .filter((query) => query.queryKey[0] === 'products' && query.queryKey[1] === 'list');
    assert.equal(listEntries.length, 3, '三个参数组合 = 三个独立缓存条目');
  } finally {
    client.clear(); // 同上：释放 gcTime 定时器，避免测试进程滞留 5 分钟
    server.close();
  }
});
