/**
 * BETE-25 / T06 MSW：Mock 经 HTTP 层可被测试复用（AC-1/AC-2）。
 *  - msw/node 启动真实拦截，fetch /api/health 走与 dev 相同的 handlers；
 *  - 成功 / 延迟 / 失败三类基础响应按场景切换；
 *  - 场景白名单解析（VITE_MSW_SCENARIO 非法值回落 success）。
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createMockServer } from '@/mocks/server';
import { HEALTH_DELAY_MS, HEALTH_PATH } from '@/mocks/handlers/health';
import { resolveScenario, SCENARIOS } from '@/mocks/scenarios';

const URL = `http://localhost${HEALTH_PATH}`;

/** 每用例独立 server，用完即关（不污染其他套件的全局 fetch）。 */
async function withServer(scenario, fn) {
  const server = createMockServer(scenario);
  server.listen({ onUnhandledFrame: 'bypass' });
  try {
    await fn();
  } finally {
    server.close();
  }
}

test('success 场景：立即 200 + 统一信封 + Mock 数据', async () => {
  await withServer('success', async () => {
    const startedAt = Date.now();
    const res = await globalThis.fetch(URL);
    const elapsed = Date.now() - startedAt;

    assert.equal(res.status, 200);
    assert.ok(elapsed < HEALTH_DELAY_MS, `success 不应延迟（实际 ${elapsed}ms）`);
    const body = await res.json();
    assert.equal(body.code, 'OK');
    assert.equal(body.data.status, 'up');
    assert.equal(body.data.mock, true);
  });
});

test('delay 场景：延迟 ≥ HEALTH_DELAY_MS 后仍返回成功数据', async () => {
  await withServer('delay', async () => {
    const startedAt = Date.now();
    const res = await globalThis.fetch(URL);
    const elapsed = Date.now() - startedAt;

    assert.equal(res.status, 200);
    // 计时容差下限：延迟必须真实发生（80% 阈值防调度抖动误判）
    assert.ok(
      elapsed >= HEALTH_DELAY_MS * 0.8,
      `delay 场景应延迟约 ${HEALTH_DELAY_MS}ms（实际 ${elapsed}ms）`,
    );
    const body = await res.json();
    assert.equal(body.code, 'OK');
  });
});

test('failure 场景：500 + 错误信封，不含堆栈等敏感信息', async () => {
  await withServer('failure', async () => {
    const res = await globalThis.fetch(URL);
    assert.equal(res.status, 500);
    const text = await res.text();
    const body = JSON.parse(text);
    assert.equal(body.code, 'MOCK_INTERNAL_ERROR');
    assert.equal(body.data, null);
    // 断言：错误体不泄漏敏感数据（堆栈 / 栈帧路径）
    assert.ok(!text.includes('at '), '错误信息不应包含堆栈帧');
    assert.ok(!text.includes('.ts:'), '错误信息不应包含源码路径');
  });
});

test('场景解析：白名单命中，非法值/缺省回落 success', () => {
  assert.deepEqual([...SCENARIOS], ['success', 'delay', 'failure']);
  assert.equal(resolveScenario('success'), 'success');
  assert.equal(resolveScenario('delay'), 'delay');
  assert.equal(resolveScenario('failure'), 'failure');
  assert.equal(resolveScenario('unknown'), 'success');
  assert.equal(resolveScenario(undefined), 'success');
});
