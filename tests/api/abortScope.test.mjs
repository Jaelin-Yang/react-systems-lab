/**
 * BETE-26 / T09 取消与竞态（AC-1/AC-2）。
 *  - AC-1：AbortSignal 贯穿统一 Client，取消归类为 kind=cancel，
 *    不与业务/HTTP 错误混淆，且不触发 401/403/500 状态钩子；
 *  - AC-2：「新输入取消旧请求」——旧请求 cancel 拒绝、过期结果不落地，
 *    最终结果恒为最新一次（机制级测试，MSW 延迟端点可复现 Network 观察）。
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { http, HttpResponse, delay } from 'msw';
import { createMockServer } from '@/mocks/server';
import { HEALTH_PATH } from '@/mocks/handlers/health';
import { apiClient, get } from '@/api/client';
import { ApiError } from '@/api/errors';
import {
  setUnauthorizedHandler,
  setForbiddenHandler,
  setServerErrorHandler,
  resetInterceptorState,
} from '@/api/interceptors';
import { createAbortScope } from '@/api/abortScope';

// node 下 axios 需要绝对地址：测试统一指向本地 MSW 拦截（与 client.test.mjs 同惯例）
apiClient.defaults.baseURL = 'http://localhost';

const SEARCH_PATH = '/api/search';
/** 延迟端点响应时长：保证"新输入"先于旧响应到达（AC-2 竞态窗口）。 */
const SEARCH_DELAY_MS = 200;

/** 延迟搜索端点：按 q 回显；与 delay 场景 health 端点同为 Network 可观察的延迟样本。 */
function createSearchHandler() {
  return http.get(`*${SEARCH_PATH}`, async ({ request }) => {
    // .mjs 测试无 eslint host globals，按仓库惯例走 globalThis
    const q = new globalThis.URL(request.url).searchParams.get('q') ?? '';
    await delay(SEARCH_DELAY_MS);
    return HttpResponse.json({ code: 'OK', data: { q, items: [`item:${q}`] } });
  });
}

/** 用例级 server：每例独立启停，不污染其他套件（沿用 client.test.mjs 惯例）。 */
async function withServer(scenario, fn, extraHandlers = []) {
  const server = createMockServer(scenario);
  server.listen({ onUnhandledFrame: 'bypass' });
  if (extraHandlers.length > 0) server.use(...extraHandlers);
  try {
    await fn(server);
  } finally {
    server.close();
  }
}

const sleep = (ms) => new Promise((resolve) => globalThis.setTimeout(resolve, ms));

test('AC-1：取消归类为 cancel —— 不与业务/HTTP 错误混淆，不触发状态钩子', async () => {
  const fired = [];
  setUnauthorizedHandler(() => fired.push('unauthorized'));
  setForbiddenHandler(() => fired.push('forbidden'));
  setServerErrorHandler(() => fired.push('serverError'));
  try {
    // failure 场景：health 端点用于 HTTP 对照；search 走延迟 extra handler
    await withServer(
      'failure',
      async () => {
        // ① 取消路径：kind=cancel，不携带 status/code，状态钩子零触发
        const controller = new globalThis.AbortController();
        const pending = get(SEARCH_PATH, { params: { q: 'cancel-me' }, signal: controller.signal });
        globalThis.setTimeout(() => controller.abort(), 30);
        await assert.rejects(pending, (err) => {
          assert.ok(err instanceof ApiError);
          assert.equal(err.kind, 'cancel');
          assert.notEqual(err.kind, 'http', '取消不得归类为 HTTP 错误');
          assert.notEqual(err.kind, 'business', '取消不得归类为业务错误');
          assert.equal(err.status, undefined, 'cancel 不携带 HTTP 状态码');
          assert.equal(err.code, undefined, 'cancel 不携带业务错误码');
          return true;
        });
        assert.deepEqual(fired, [], '取消不得触发任何 401/403/500 状态钩子');

        // ② 对照：HTTP 500 正常归类并触发钩子 —— 证明分类边界真实生效
        await assert.rejects(
          () => get(HEALTH_PATH),
          (err) => {
            assert.ok(err instanceof ApiError);
            assert.equal(err.kind, 'http');
            assert.equal(err.status, 500);
            return true;
          },
        );
        assert.deepEqual(fired, ['serverError'], 'http 500 应触发 serverError 钩子');
      },
      [createSearchHandler()],
    );
  } finally {
    resetInterceptorState();
  }
});

test('AC-2：新输入取消旧请求 —— 旧请求 cancel 拒绝，最终结果为最新一次', async () => {
  await withServer(
    'success',
    async () => {
      const scope = createAbortScope();
      let shown = null;
      let firstOutcome = null;

      // 第 1 次输入：慢请求发出并在途
      const run1 = scope.begin();
      const p1 = get(SEARCH_PATH, { params: { q: 'first' }, signal: run1.signal }).then(
        (data) => {
          firstOutcome = { ok: true, data };
          if (run1.isCurrent()) shown = data; // 过期防护：非最新轮不落地
        },
        (err) => {
          firstOutcome = { ok: false, err };
        },
      );
      await sleep(50); // 确保第 1 个请求已真正发出（竞态窗口）

      // 第 2 次输入（新输入）→ 旧请求被取消
      const run2 = scope.begin();
      const p2 = get(SEARCH_PATH, { params: { q: 'second' }, signal: run2.signal }).then((data) => {
        if (run2.isCurrent()) shown = data;
        return data;
      });

      await Promise.all([p1, p2]);

      // 旧请求：以 cancel 拒绝（不是业务失败，也不是超时/网络错误）
      assert.equal(firstOutcome.ok, false, '旧请求必须被取消而非成功返回');
      assert.ok(firstOutcome.err instanceof ApiError);
      assert.equal(firstOutcome.err.kind, 'cancel');

      // 过期防护：旧轮 isCurrent=false，新轮 isCurrent=true
      assert.equal(run1.isCurrent(), false, '被取代的轮次必须过期');
      assert.equal(run2.isCurrent(), true, '最新轮次保持有效');

      // 最终结果 = 最新一次输入
      assert.equal(shown.q, 'second', '最终结果必须为最新一次输入');
      assert.deepEqual(shown.items, ['item:second']);
    },
    [createSearchHandler()],
  );
});

test('AC-2：过期双保险 —— 响应到达但输入已更新时，isCurrent() 拦下过期结果', async () => {
  await withServer(
    'success',
    async () => {
      const scope = createAbortScope();

      // 第 1 轮不挂 signal：模拟"响应已到达落地边界"的场景
      const run1 = scope.begin();
      const p1 = get(SEARCH_PATH, { params: { q: 'stale' } });

      // 结果落地前发生新输入
      const run2 = scope.begin();

      const staleData = await p1;
      assert.equal(staleData.q, 'stale', '响应本身照常到达');
      assert.equal(run1.isCurrent(), false, '过期轮次必须被识别为非最新 → 结果丢弃');

      // 最新轮照常工作
      const fresh = await get(SEARCH_PATH, { params: { q: 'fresh' }, signal: run2.signal });
      assert.equal(run2.isCurrent(), true);
      assert.equal(fresh.q, 'fresh');
    },
    [createSearchHandler()],
  );
});

test('AC-2：scope.abort()（组件卸载清理语义）—— 在途请求 cancel，作用域可复用', async () => {
  await withServer(
    'success',
    async () => {
      const scope = createAbortScope();

      const run1 = scope.begin();
      const pending = get(SEARCH_PATH, { params: { q: 'unmount' }, signal: run1.signal });
      await sleep(30); // 请求在途时卸载
      scope.abort();

      await assert.rejects(pending, (err) => {
        assert.ok(err instanceof ApiError);
        assert.equal(err.kind, 'cancel', '卸载清理取消的请求必须归类为 cancel');
        return true;
      });
      assert.equal(run1.isCurrent(), false, 'abort 后当前轮次过期');

      // abort 后作用域可开始新一轮（等价于重新进入场景）
      const run2 = scope.begin();
      const data = await get(SEARCH_PATH, { params: { q: 'again' }, signal: run2.signal });
      assert.equal(run2.isCurrent(), true);
      assert.equal(data.q, 'again');
    },
    [createSearchHandler()],
  );
});
