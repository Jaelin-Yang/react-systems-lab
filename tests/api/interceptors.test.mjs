/**
 * BETE-25 / T08 请求响应拦截器（AC-5）。
 *  - 请求拦截器：Token 注入扩展点（provider / skipAuth）；
 *  - 响应拦截器：401/403/500 状态码钩子 + 并发 401 单次触发（闩锁机制）；
 *  - 错误信息不泄漏敏感数据（堆栈 / 源码路径 / 凭证字段断言）。
 */
import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { http, HttpResponse } from 'msw';
import { createMockServer } from '@/mocks/server';
import { apiClient, get } from '@/api/client';
import {
  setTokenProvider,
  setUnauthorizedHandler,
  setForbiddenHandler,
  setServerErrorHandler,
  resetInterceptorState,
} from '@/api/interceptors';
import { ApiError } from '@/api/errors';

// node 下 axios 需要绝对地址：测试统一指向本地 MSW 拦截
apiClient.defaults.baseURL = 'http://localhost';

// 拦截器是模块级全局副作用：逐例复位，防互相污染
beforeEach(() => resetInterceptorState());
afterEach(() => resetInterceptorState());

/** 用例级 server：每例独立启停。 */
async function withServer(fn, handlers = []) {
  const server = createMockServer('success');
  server.listen({ onUnhandledFrame: 'bypass' });
  if (handlers.length > 0) server.use(...handlers);
  try {
    await fn();
  } finally {
    server.close();
  }
}

/** 回显 Authorization 请求头的 handler。 */
const echoAuthHandler = http.get('*/api/whoami', ({ request }) =>
  HttpResponse.json({ code: 'OK', data: { auth: request.headers.get('authorization') } }),
);

/** 统一 401 handler（可按需断言钩子调用次数）。 */
const make401Handler = () =>
  http.get('*/api/protected', () =>
    HttpResponse.json(
      { code: 'UNAUTHORIZED', message: 'login required', data: null },
      { status: 401 },
    ),
  );

test('请求拦截器：Token 注入扩展点 → Authorization: Bearer <token>', async () => {
  setTokenProvider(async () => 'tok-123');
  await withServer(async () => {
    const data = await get('/api/whoami');
    assert.equal(data.auth, 'Bearer tok-123');
  }, [echoAuthHandler]);
});

test('请求拦截器：skipAuth=true 按请求跳过 Token 注入', async () => {
  setTokenProvider(() => 'tok-123');
  await withServer(async () => {
    const data = await get('/api/whoami', { skipAuth: true });
    assert.equal(data.auth, null);
  }, [echoAuthHandler]);
});

test('401：钩子触发 + 错误归一为 kind=http/status=401', async () => {
  let calls = 0;
  setUnauthorizedHandler(() => {
    calls += 1;
  });
  await withServer(async () => {
    await assert.rejects(
      () => get('/api/protected'),
      (err) => {
        assert.ok(err instanceof ApiError);
        assert.equal(err.kind, 'http');
        assert.equal(err.status, 401);
        assert.equal(err.code, 'UNAUTHORIZED');
        return true;
      },
    );
    assert.equal(calls, 1);
  }, [make401Handler()]);
});

test('并发 401：多个请求同时 401 → 钩子仅触发一次（闩锁机制）', async () => {
  let calls = 0;
  setUnauthorizedHandler(() => {
    calls += 1;
  });
  await withServer(async () => {
    const results = await Promise.allSettled([
      get('/api/protected'),
      get('/api/protected'),
      get('/api/protected'),
    ]);
    for (const result of results) {
      assert.equal(result.status, 'rejected');
      assert.ok(result.reason instanceof ApiError);
      assert.equal(result.reason.status, 401);
    }
    assert.equal(calls, 1, `并发 401 应只触发一次（实际 ${calls}）`);

    // 闩锁保持：同会话内后续 401 不重复触发，直到 resetInterceptorState 复位
    await assert.rejects(() => get('/api/protected'));
    assert.equal(calls, 1);
  }, [make401Handler()]);
});

test('401 闩锁复位：任一 2xx 响应后，下一次会话过期可再次触发钩子', async () => {
  let calls = 0;
  setUnauthorizedHandler(() => {
    calls += 1;
  });
  await withServer(async () => {
    // 第一次 401 → 触发一次
    await assert.rejects(() => get('/api/protected'));
    assert.equal(calls, 1);
    // 闩锁保持：无 2xx 时后续 401 不重复触发
    await assert.rejects(() => get('/api/protected'));
    assert.equal(calls, 1);
    // 任一 2xx 到达 → 闩锁复位（SPA 无整页导航，不能依赖页面导航复位）
    await get('/api/whoami');
    // 会话再次过期 → 钩子第二次触发
    await assert.rejects(() => get('/api/protected'));
    assert.equal(calls, 2, `2xx 复位后再次 401 应触发第二次（实际 ${calls}）`);
  }, [make401Handler(), echoAuthHandler]);
});

test('tokenProvider 抛出 → ApiError(kind=token) 且 cause 保留（AC-4）', async () => {
  setTokenProvider(async () => {
    throw new Error('storage blocked');
  });
  await withServer(async () => {
    await assert.rejects(
      () => get('/api/whoami'),
      (err) => {
        assert.ok(err instanceof ApiError, 'token 错误必须归一为 ApiError');
        assert.equal(err.kind, 'token');
        assert.ok(err.cause instanceof Error, '原始异常保留在 cause');
        assert.equal(err.cause.message, 'storage blocked');
        return true;
      },
    );
  }, [echoAuthHandler]);
});

test('403：钩子触发 + kind=http/status=403', async () => {
  let calls = 0;
  setForbiddenHandler(() => {
    calls += 1;
  });
  const forbiddenHandler = http.get('*/api/admin', () =>
    HttpResponse.json({ code: 'FORBIDDEN', message: 'no permission', data: null }, { status: 403 }),
  );
  await withServer(async () => {
    await assert.rejects(
      () => get('/api/admin'),
      (err) => {
        assert.ok(err instanceof ApiError);
        assert.equal(err.kind, 'http');
        assert.equal(err.status, 403);
        return true;
      },
    );
    assert.equal(calls, 1);
  }, [forbiddenHandler]);
});

test('500：钩子收到状态码 + kind=http/status=500', async () => {
  let received = null;
  setServerErrorHandler((status) => {
    received = status;
  });
  const serverError500 = http.get('*/api/boom', () =>
    HttpResponse.json({ code: 'INTERNAL', message: 'internal error', data: null }, { status: 500 }),
  );
  await withServer(async () => {
    await assert.rejects(
      () => get('/api/boom'),
      (err) => {
        assert.ok(err instanceof ApiError);
        assert.equal(err.kind, 'http');
        assert.equal(err.status, 500);
        return true;
      },
    );
    assert.equal(received, 500);
  }, [serverError500]);
});

test('敏感数据：错误 message 不含堆栈 / 源码路径 / 凭证字段', async () => {
  const leakyHandler = http.get('*/api/leaky', () =>
    HttpResponse.json(
      {
        code: 'INTERNAL',
        message: 'internal error',
        data: null,
        stack: 'at handler (/app/src/secret.ts:12:3)',
        token: 'super-secret-token',
      },
      { status: 500 },
    ),
  );
  await withServer(async () => {
    await assert.rejects(
      () => get('/api/leaky'),
      (err) => {
        assert.ok(err instanceof ApiError);
        assert.equal(err.status, 500);
        // 只提取信封的 code/message/data；body 中的 stack/token 字段不进入错误对象
        assert.equal(err.message, 'internal error');
        assert.equal(err.data, null);
        const text = `${err.message} ${String(err)}`;
        assert.ok(!text.includes('.ts:'), '错误信息不应包含源码路径');
        assert.ok(!text.includes('at '), '错误信息不应包含堆栈帧');
        assert.ok(!text.includes('super-secret-token'), '错误信息不应包含凭证');
        return true;
      },
    );
  }, [leakyHandler]);
});
