/**
 * BETE-26 / T11 请求治理实验（AC-6 / AC-7）。
 *  - AC-6：并发、去重/缓存命中、重试退避、失败分类、耗时统计五类指标均可展示；
 *    实验可重置；重复运行结果稳定（失败分类为确定性场景表，无随机）；
 *  - AC-7：docs 明确区分缓存 / 去重 / 并发限制，每项指标来源可追溯。
 *
 * 注意：本文件不 import render.mjs（不需要 SSR），window 保持未定义 ——
 * axios 模块求值的 hasBrowserEnv 分支走 node 回落，无需 location shim。
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { URL } from 'node:url';
import { EXPERIMENTS, createInitialRuns, defaultParams } from '@/features/playground/experiments';
import { SIMULATORS } from '@/features/playground/simulate';

/**
 * 同步调度器：把 hooks.schedule 变成可排空的队列（毫秒延迟不实际等待），
 * 让模拟器以确定性顺序跑完，拿到最终指标 / 时间线 / 收尾状态。
 */
function runSimulator(key, overrides = {}) {
  const def = EXPERIMENTS.find((item) => item.key === key);
  assert.ok(def, `未找到实验定义 ${key}`);
  const params = { ...defaultParams(def), ...overrides };
  const logs = [];
  const metricsHistory = [];
  let timeline = [];
  let outcome = null;
  let summary = '';
  const queue = [];

  SIMULATORS[key](params, {
    log: (level, message) => logs.push({ level, message }),
    setMetrics: (metrics) => metricsHistory.push(metrics),
    setTimeline: (entries) => {
      timeline = entries;
    },
    finish: (o, s) => {
      outcome = o;
      summary = s;
    },
    schedule: (fn) => {
      queue.push(fn);
    },
    cancelled: () => false,
  });

  let guard = 0;
  while (queue.length > 0) {
    if (++guard > 10_000) throw new Error(`${key}: 调度队列未收敛`);
    queue.shift()();
  }
  return { logs, metrics: metricsHistory.at(-1) ?? null, timeline, outcome, summary };
}

const valueOf = (metrics, label) => metrics.find((m) => m.label === label)?.value;

test('AC-6：五类治理指标均可展示（并发 / 去重缓存 / 重试 / 失败分类 / 耗时）', () => {
  const labelsOf = (key) => runSimulator(key).metrics.map((m) => m.label);

  // 并发 + 耗时统计
  const concurrency = labelsOf('concurrency');
  for (const label of ['请求数', '成功率', '总耗时', '平均耗时']) {
    assert.ok(concurrency.includes(label), `并发实验缺指标「${label}」`);
  }

  // 去重合并 + 缓存命中
  const dedup = labelsOf('dedup');
  for (const label of ['触发次数', '实际发出', '去重合并', '总耗时']) {
    assert.ok(dedup.includes(label), `去重实验缺指标「${label}」`);
  }
  const cache = labelsOf('cache');
  for (const label of ['访问次数', '缓存命中', '实际请求', '命中率']) {
    assert.ok(cache.includes(label), `缓存实验缺指标「${label}」`);
  }

  // 重试退避
  const retry = labelsOf('retry');
  for (const label of ['请求数', '重试次数', '成功率', '总耗时']) {
    assert.ok(retry.includes(label), `重试实验缺指标「${label}」`);
  }

  // 失败分类（T11 新增）
  const failure = labelsOf('failureClass');
  for (const label of ['已分类', '不重试', '重试后成功', '总耗时']) {
    assert.ok(failure.includes(label), `失败分类实验缺指标「${label}」`);
  }
});

test('AC-6：失败分类按真实策略判定 —— 六类全覆盖，5 拒绝 / 3 放行重试', () => {
  const run = runSimulator('failureClass');
  const joined = run.logs.map((l) => l.message).join('\n');

  // 场景表覆盖 ApiError 六类
  for (const kind of ['http', 'business', 'cancel', 'token', 'network', 'timeout']) {
    assert.ok(joined.includes(`ApiError(${kind}`), `场景表应覆盖 ApiError ${kind}`);
  }

  // shouldRetryQuery 判定结果：401/404/business/cancel/token 拒绝；5xx/network/timeout 放行
  const denied = run.logs.filter((l) => l.level === 'ERROR');
  const retried = run.logs.filter((l) => l.level === 'RETRY');
  assert.equal(denied.length, 5, `应有 5 个拒绝重试场景，实际 ${denied.length}`);
  assert.equal(retried.length, 3, `应有 3 个放行重试场景，实际 ${retried.length}`);
  assert.ok(joined.includes('shouldRetryQuery'), '日志应标明判定来源 shouldRetryQuery');
  assert.ok(joined.includes('本地模拟，无网络请求'), '起始日志应带本地模拟标记');

  // 默认参数收尾：部分场景最终失败 → partial
  assert.equal(run.outcome, 'partial');
  assert.equal(run.summary, '分类 8 · 不重试 5 · 重试后成功 3');
  // 时间线：5 条不重试 + 3 ×（退避 + 成功）
  assert.equal(run.timeline.length, 11, `默认参数应产生 11 条时间线，实际 ${run.timeline.length}`);
  assert.equal(valueOf(run.metrics, '已分类'), '8/8');
  assert.equal(valueOf(run.metrics, '不重试'), '5');
  assert.equal(valueOf(run.metrics, '重试后成功'), '3');
});

test('AC-6：实验可重置 —— failureClass 初始回 idle、结果清空，容器 handleReset 同语义', () => {
  const runs = createInitialRuns();
  const run = runs.failureClass;
  assert.equal(run.status, 'idle');
  assert.equal(run.metrics, null);
  assert.deepEqual(run.timeline, []);
  assert.deepEqual(run.logs, []);
  for (const paramKey of ['maxRetry', 'backoff', 'delay']) {
    assert.ok(paramKey in run.params, `重置应保留参数默认值 ${paramKey}`);
  }

  // 容器 handleReset（PlaygroundPage 源码级，与 playground.test.mjs 同惯例）
  const page = readFileSync(
    new URL('../../src/features/playground/PlaygroundPage.tsx', import.meta.url),
    'utf8',
  );
  const reset = page.match(
    /const handleReset[\s\S]*?\}, \[activeKey, clearTimers, announce\]\);/,
  )?.[0];
  assert.ok(reset, '未匹配到 handleReset 实现');
  assert.ok(reset.includes("status: 'idle'"), 'handleReset 应写回 idle');
  assert.ok(
    reset.includes('metrics: null') && reset.includes('timeline: []') && reset.includes('logs: []'),
    'handleReset 应清空结果与日志',
  );
});

test('AC-6：重复运行结果稳定 —— 确定性场景表两次运行一致；上限 0 → failed', () => {
  const first = runSimulator('failureClass');
  const second = runSimulator('failureClass');
  assert.deepEqual(second.timeline, first.timeline, '两次运行时间线应一致');
  assert.equal(second.outcome, first.outcome, '两次运行收尾状态应一致');
  assert.equal(second.summary, first.summary, '两次运行收尾摘要应一致');
  // 指标除「总耗时」（Date.now 真实计时）外逐项一致
  const strip = (metrics) => metrics.filter((m) => m.label !== '总耗时');
  assert.deepEqual(strip(second.metrics), strip(first.metrics), '除总耗时外指标应一致');

  // 上限截断分支：maxRetry=0 → 策略放行也被截断 → 全部失败 → failed
  const capped = runSimulator('failureClass', { maxRetry: 0 });
  assert.equal(capped.outcome, 'failed', 'maxRetry=0 时应以 failed 收尾');
  assert.equal(
    capped.logs.filter((l) => l.level === 'RETRY').length,
    0,
    '上限为 0 不应放行任何重试',
  );
  assert.equal(capped.logs.filter((l) => l.level === 'ERROR').length, 8, '8 个场景最终都失败');
  assert.equal(valueOf(capped.metrics, '不重试'), '8');
  assert.equal(valueOf(capped.metrics, '重试后成功'), '0');
  assert.ok(
    capped.logs.some((l) => l.message.includes('maxRetry=0 截断')),
    '日志应说明上限截断而非策略拒绝',
  );
});

test('AC-7：docs 明确区分缓存 / 去重 / 并发限制，不混为一谈', () => {
  const doc = readFileSync(new URL('../../docs/request-governance.md', import.meta.url), 'utf8');

  // 三者必须同时出现且各自有概念锚点
  for (const term of ['缓存', '去重', '并发限制']) {
    assert.ok(doc.includes(term), `文档应讨论「${term}」`);
  }
  // 时机边界词：去重看在途、缓存看响应完成后的窗口、并发限制照发请求
  assert.ok(doc.includes('在途'), '应写明去重的生效时机是请求在途');
  assert.ok(doc.includes('响应完成后'), '应写明缓存的生效时机是响应完成后');
  assert.ok(doc.includes('请求照发'), '应写明并发限制下请求照发（只排队）');

  // 明确的非混同断言（AC-7：不将三者混为一谈）
  assert.ok(doc.includes('去重不是缓存'), '应显式声明去重不是缓存');
  assert.ok(doc.includes('缓存不是去重'), '应显式声明缓存不是去重');
  assert.ok(doc.includes('并发限制既不去重也不缓存'), '应显式声明并发限制不兼任另外两者');
});

test('AC-7：每项指标来源可追溯（Date.now / performance.now / shouldRetryQuery / ApiError）', () => {
  const doc = readFileSync(new URL('../../docs/request-governance.md', import.meta.url), 'utf8');

  // 来源标识符必须落到文档
  for (const source of ['Date.now()', 'performance.now()', 'shouldRetryQuery', 'ApiError']) {
    assert.ok(doc.includes(source), `docs 应给出指标来源 ${source}`);
  }

  // 五类指标名逐项可查
  for (const metric of [
    '总耗时',
    '平均耗时',
    '去重合并',
    '缓存命中',
    '重试次数',
    '不重试',
    '重试后成功',
  ]) {
    assert.ok(doc.includes(metric), `docs 应列出指标「${metric}」的来源`);
  }
});

test('收尾：Query Key 约定文档存在，与代码入口 queryKeys.ts 一致', () => {
  const doc = readFileSync(new URL('../../docs/query-key-convention.md', import.meta.url), 'utf8');
  const keys = readFileSync(new URL('../../src/api/queryKeys.ts', import.meta.url), 'utf8');

  assert.ok(doc.includes('productKeys.list'), '文档应引用代码入口 productKeys.list');
  assert.ok(keys.includes('productKeys.list'), '代码入口应含 productKeys.list（文档引用不失效）');
  assert.ok(doc.includes('参数整体进 Key'), '应写明 AC-5 的参数整体进 Key 规则');
  assert.ok(doc.includes('invalidateQueries'), '应给出失效范围示例');
  assert.ok(doc.includes('Zustand'), '应写明与 Zustand 的职责分界');
});
