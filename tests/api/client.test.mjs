/**
 * BETE-25 / T07 统一 Axios Client（AC-3/AC-4）。
 *  - 统一实例发出 + 信封解析（成功返回 data，业务失败抛 business）；
 *  - HTTP / 超时 / 网络 / 取消四类传输错误可区分；
 *  - 错误结构稳定（kind/status/code/data/cause），不吞异常。
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { http, HttpResponse, delay } from 'msw';
import { createMockServer } from '@/mocks/server';
import { HEALTH_PATH } from '@/mocks/handlers/health';
import { apiClient, get, request, parseEnvelope } from '@/api/client';
import { ApiError } from '@/api/errors';

// node 下 axios 需要绝对地址：测试统一指向本地 MSW 拦截
apiClient.defaults.baseURL = 'http://localhost';

/** 用例级 server：每例独立启停，不污染其他套件。 */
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

test('success：统一 Client 发出并解析信封，返回 data', async () => {
  await withServer('success', async () => {
    const data = await get(HEALTH_PATH);
    assert.equal(data.status, 'up');
    assert.equal(data.mock, true);
  });
});

test('HTTP 错误：failure 场景 → kind=http + status + 信封 code/message', async () => {
  await withServer('failure', async () => {
    await assert.rejects(
      () => get(HEALTH_PATH),
      (err) => {
        assert.ok(err instanceof ApiError);
        assert.equal(err.kind, 'http');
        assert.equal(err.status, 500);
        assert.equal(err.code, 'MOCK_INTERNAL_ERROR');
        assert.equal(err.message, 'mock failure scenario');
        assert.ok(err.cause, '原始错误必须保留在 cause（不吞异常）');
        return true;
      },
    );
  });
});

test('业务错误：2xx + 非成功码 → kind=business，边界与 HTTP 错误分离', async () => {
  const bizHandler = http.get('*/api/inventory', () =>
    HttpResponse.json({
      code: 'BIZ_OUT_OF_STOCK',
      message: 'insufficient stock',
      data: { remaining: 0 },
    }),
  );
  await withServer(
    'success',
    async () => {
      await assert.rejects(
        () => get('/api/inventory'),
        (err) => {
          assert.ok(err instanceof ApiError);
          assert.equal(err.kind, 'business');
          assert.equal(err.code, 'BIZ_OUT_OF_STOCK');
          assert.equal(err.message, 'insufficient stock');
          assert.deepEqual(err.data, { remaining: 0 });
          assert.equal(err.status, undefined, '业务错误不应带 HTTP 状态码');
          return true;
        },
      );
    },
    [bizHandler],
  );
});

test('超时：响应慢于 timeout → kind=timeout（与网络错误可区分）', async () => {
  const slowHandler = http.get('*/api/slow', async () => {
    await delay(400);
    return HttpResponse.json({ code: 'OK', data: null });
  });
  await withServer(
    'success',
    async () => {
      await assert.rejects(
        () => request({ method: 'GET', url: '/api/slow', timeout: 50 }),
        (err) => {
          assert.ok(err instanceof ApiError);
          assert.equal(err.kind, 'timeout');
          return true;
        },
      );
    },
    [slowHandler],
  );
});

test('网络异常：连接被拒（无 response）→ kind=network', async () => {
  await withServer('success', async () => {
    // 端口 9（discard）无服务；路径无 handler → bypass 到真实网络 → ECONNREFUSED
    await assert.rejects(
      () => get('/api/no-handler', { baseURL: 'http://127.0.0.1:9' }),
      (err) => {
        assert.ok(err instanceof ApiError);
        assert.equal(err.kind, 'network');
        return true;
      },
    );
  });
});

test('取消：AbortSignal 中止 → kind=cancel（不误判为普通业务失败）', async () => {
  await withServer('delay', async () => {
    // .mjs 测试无 eslint host globals，按仓库惯例走 globalThis
    const controller = new globalThis.AbortController();
    const pending = get(HEALTH_PATH, { signal: controller.signal });
    globalThis.setTimeout(() => controller.abort(), 20);
    await assert.rejects(pending, (err) => {
      assert.ok(err instanceof ApiError);
      assert.equal(err.kind, 'cancel');
      return true;
    });
  });
});

test('配置扩展：skipParse=true 跳过信封解析，原样返回响应体', async () => {
  await withServer('success', async () => {
    const body = await request({ method: 'GET', url: HEALTH_PATH, skipParse: true });
    assert.equal(body.code, 'OK');
    assert.ok(body.data);
    assert.equal(body.data.status, 'up');
  });
});

test('parseEnvelope：成功码返回 data；非成功码/非法信封抛 business', () => {
  assert.deepEqual(parseEnvelope({ code: 'OK', data: { a: 1 } }), { a: 1 });
  assert.throws(
    () => parseEnvelope({ code: 'BIZ_X', message: 'nope', data: null }),
    (err) => {
      assert.ok(err instanceof ApiError);
      assert.equal(err.kind, 'business');
      assert.equal(err.code, 'BIZ_X');
      return true;
    },
  );
  assert.throws(
    () => parseEnvelope(null),
    (err) => {
      assert.ok(err instanceof ApiError);
      assert.equal(err.kind, 'business');
      return true;
    },
  );
});
