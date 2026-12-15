import { ApiError } from '@/api/errors';
import { shouldRetryQuery } from '@/api/queryClient';
import type { ResultMetric } from '@/components/ResultPanel/ResultPanel';
import type { ExperimentKey, LogLevel, TimelineEntry } from './experiments';

/** 模拟器与容器的通信接口（按实验键绑定，实验间状态隔离）。 */
export interface SimulateHooks {
  /** 追加一条日志（时间戳由容器补全）。 */
  log(level: LogLevel, message: string): void;
  /** 更新指标行（运行中随进度刷新）。 */
  setMetrics(metrics: ResultMetric[]): void;
  /** 更新结果时间线。 */
  setTimeline(entries: TimelineEntry[]): void;
  /** 结束本次运行。 */
  finish(outcome: 'done' | 'partial' | 'failed', summary: string): void;
  /** 注册定时器（停止 / 重置 / 重跑时由容器统一清理）。 */
  schedule(fn: () => void, ms: number): void;
  /** 本次运行是否已被停止 / 重置 / 重跑取代。 */
  cancelled(): boolean;
}

export type SimulateFn = (params: Record<string, number>, hooks: SimulateHooks) => void;

function formatMs(ms: number): string {
  return ms >= 100 ? `${Math.round(ms)}ms` : `${ms.toFixed(1)}ms`;
}

function percent(part: number, total: number): string {
  return total > 0 ? `${Math.round((part / total) * 100)}%` : '—';
}

/** 并发控制：真实并发池（深度填充，PROJECT_PLAN §12.5）。 */
function runConcurrency(params: Record<string, number>, hooks: SimulateHooks): void {
  const limit = params.concurrency;
  const total = params.requests;
  const delayMs = params.delay;
  const failRate = params.failRate / 100;
  const start = Date.now();
  const results: boolean[] = [];
  const durations: number[] = [];
  const timeline: TimelineEntry[] = [];
  let nextId = 0;
  let active = 0;
  let finished = 0;

  const metrics = (): ResultMetric[] => [
    { label: '总耗时', value: formatMs(Date.now() - start) },
    {
      label: '平均耗时',
      value:
        durations.length > 0
          ? formatMs(durations.reduce((a, b) => a + b, 0) / durations.length)
          : '—',
    },
    { label: '成功率', value: percent(results.filter(Boolean).length, results.length) },
    { label: '请求数', value: `${results.length}/${total}` },
  ];

  hooks.log(
    'INFO',
    `开始：${total} 个模拟请求，并发上限 ${limit}，延迟 ${delayMs}ms，失败率 ${params.failRate}%（本地模拟，无网络请求）`,
  );
  hooks.setMetrics(metrics());

  const launch = () => {
    if (hooks.cancelled()) return;
    while (active < limit && nextId < total) {
      const id = ++nextId;
      active += 1;
      hooks.log('INFO', `发起请求 #${id}`);
      const began = Date.now();
      hooks.schedule(
        () => {
          if (hooks.cancelled()) return;
          active -= 1;
          finished += 1;
          const duration = Date.now() - began;
          const ok = Math.random() >= failRate;
          results.push(ok);
          durations.push(duration);
          hooks.log(
            ok ? 'OK' : 'ERROR',
            ok
              ? `请求 #${id} 完成（${duration}ms）`
              : `请求 #${id} 失败（模拟 500，${duration}ms）`,
          );
          timeline.push({
            id: `req-${id}`,
            text: `#${id} · ${duration}ms · ${ok ? '成功' : '失败'}`,
            tone: ok ? 'success' : 'error',
          });
          hooks.setMetrics(metrics());
          hooks.setTimeline([...timeline]);
          if (finished === total) {
            const okCount = results.filter(Boolean).length;
            hooks.log(
              'INFO',
              `全部完成：成功 ${okCount}/${total}，总耗时 ${formatMs(Date.now() - start)}`,
            );
            hooks.finish(
              okCount === 0 ? 'failed' : okCount < total ? 'partial' : 'done',
              `成功 ${okCount}/${total}`,
            );
          } else {
            launch();
          }
        },
        delayMs + Math.random() * 40,
      );
    }
  };

  launch();
}

/** 请求去重：同 tick 多次触发合并到一个在途请求（套模板）。 */
function runDedup(params: Record<string, number>, hooks: SimulateHooks): void {
  const triggers = params.triggers;
  const delayMs = params.delay;
  const failRate = params.failRate / 100;
  const start = Date.now();
  const timeline: TimelineEntry[] = [];
  let sent = 0;
  let merged = 0;

  const metrics = (): ResultMetric[] => [
    { label: '触发次数', value: String(triggers) },
    { label: '实际发出', value: String(sent) },
    { label: '去重合并', value: String(merged) },
    { label: '总耗时', value: formatMs(Date.now() - start) },
  ];

  hooks.log(
    'INFO',
    `连续触发 ${triggers} 次相同请求（key=GET /api/demo，延迟 ${delayMs}ms）（本地模拟，无网络请求）`,
  );
  hooks.setMetrics(metrics());

  // 全部触发发生在同一事件循环内，必然先于响应到达 → 命中在途去重。
  for (let i = 1; i <= triggers; i++) {
    if (i === 1) {
      sent = 1;
      hooks.log('INFO', '发起请求 #1（key=GET /api/demo）');
      timeline.push({ id: 't1', text: '触发 #1 · 实际发出', tone: 'info' });
      hooks.schedule(() => {
        if (hooks.cancelled()) return;
        const ok = Math.random() >= failRate;
        hooks.log(
          ok ? 'OK' : 'ERROR',
          ok
            ? `请求 #1 完成（${delayMs}ms，去重窗口关闭）`
            : '请求 #1 失败（模拟 500，去重窗口关闭）',
        );
        timeline.push({
          id: 't1-done',
          text: ok ? '请求完成 · 窗口关闭' : '请求失败 · 窗口关闭',
          tone: ok ? 'success' : 'error',
        });
        hooks.setMetrics(metrics());
        hooks.setTimeline([...timeline]);
        hooks.log('INFO', `合并 ${merged}/${triggers} 次触发，实际发出 ${sent} 个请求`);
        hooks.finish(ok ? 'done' : 'failed', `实际发出 ${sent}，合并 ${merged}`);
      }, delayMs);
    } else {
      merged += 1;
      hooks.log('WARN', `触发 #${i} 命中去重，复用 in-flight Promise`);
      timeline.push({ id: `t${i}`, text: `触发 #${i} · 去重合并`, tone: 'warning' });
    }
  }
  hooks.setTimeline([...timeline]);
}

/** 缓存策略：首次请求 / 期内命中 / 过期重取（套模板）。 */
function runCache(params: Record<string, number>, hooks: SimulateHooks): void {
  const accesses = params.accesses;
  const staleMs = params.staleTime;
  const delayMs = params.delay;
  const timeline: TimelineEntry[] = [];
  let lastAt = 0;
  let hits = 0;
  let misses = 0;
  let done = 0;

  const metrics = (): ResultMetric[] => [
    { label: '访问次数', value: `${done}/${accesses}` },
    { label: '缓存命中', value: String(hits) },
    { label: '实际请求', value: String(misses) },
    { label: '命中率', value: percent(hits, done) },
  ];

  hooks.log(
    'INFO',
    `开始：${accesses} 次访问，staleTime ${staleMs}ms，延迟 ${delayMs}ms（本地模拟，无网络请求）`,
  );
  hooks.setMetrics(metrics());

  const visit = (index: number) => {
    if (hooks.cancelled()) return;
    if (index > accesses) {
      hooks.log('INFO', `完成：命中 ${hits}/${accesses}，实际请求 ${misses} 次`);
      hooks.finish('done', `命中 ${hits}/${accesses}`);
      return;
    }
    const age = Date.now() - lastAt;
    const first = lastAt === 0;
    if (!first && age < staleMs) {
      hits += 1;
      done += 1;
      hooks.log('OK', `访问 #${index} 缓存命中（${age}ms < ${staleMs}ms）`);
      timeline.push({
        id: `v${index}`,
        text: `访问 #${index} · 命中（${age}ms）`,
        tone: 'success',
      });
      hooks.setMetrics(metrics());
      hooks.setTimeline([...timeline]);
      hooks.schedule(() => visit(index + 1), 30);
    } else {
      misses += 1;
      hooks.log(
        'INFO',
        first
          ? `访问 #${index} 缓存未命中，发起首次请求`
          : `访问 #${index} 缓存过期（${age}ms ≥ ${staleMs}ms），重新请求`,
      );
      timeline.push({
        id: `v${index}`,
        text: first ? `访问 #${index} · 未命中` : `访问 #${index} · 过期重取`,
        tone: first ? 'info' : 'warning',
      });
      hooks.setMetrics(metrics());
      hooks.setTimeline([...timeline]);
      hooks.schedule(() => {
        if (hooks.cancelled()) return;
        lastAt = Date.now();
        done += 1;
        hooks.log('OK', `请求完成（${delayMs}ms），写入缓存`);
        timeline.push({ id: `v${index}-f`, text: `访问 #${index} · 请求完成`, tone: 'success' });
        hooks.setMetrics(metrics());
        hooks.setTimeline([...timeline]);
        hooks.schedule(() => visit(index + 1), 30);
      }, delayMs);
    }
  };

  visit(1);
}

/** 重试退避：指数退避 + 重试耗尽（深度填充，PROJECT_PLAN §12.5）。 */
function runRetry(params: Record<string, number>, hooks: SimulateHooks): void {
  const total = params.requests;
  const maxRetry = params.maxRetry;
  const backoff = params.backoff;
  const failRate = params.failRate / 100;
  const start = Date.now();
  const timeline: TimelineEntry[] = [];
  const results: boolean[] = [];
  let retries = 0;

  const metrics = (): ResultMetric[] => [
    { label: '请求数', value: `${results.length}/${total}` },
    { label: '重试次数', value: String(retries) },
    { label: '成功率', value: percent(results.filter(Boolean).length, results.length) },
    { label: '总耗时', value: formatMs(Date.now() - start) },
  ];

  hooks.log(
    'INFO',
    `开始：${total} 个请求，最多重试 ${maxRetry} 次，退避基数 ${backoff}ms，失败率 ${params.failRate}%（本地模拟，无网络请求）`,
  );
  hooks.setMetrics(metrics());

  const nextRequest = (prevId: number) => {
    if (hooks.cancelled()) return;
    if (prevId >= total) {
      const okCount = results.filter(Boolean).length;
      hooks.log(
        'INFO',
        `完成：成功 ${okCount}/${total}，共重试 ${retries} 次，总耗时 ${formatMs(Date.now() - start)}`,
      );
      hooks.finish(
        okCount === 0 ? 'failed' : okCount < total ? 'partial' : 'done',
        `成功 ${okCount}/${total}，重试 ${retries} 次`,
      );
    } else {
      attempt(prevId + 1, 0);
    }
  };

  const attempt = (reqId: number, tries: number) => {
    if (hooks.cancelled()) return;
    // 首次尝试小延迟后发出；第 n 次重试等待 backoff × 2ⁿ⁻¹。
    const wait = tries === 0 ? 40 : backoff * 2 ** (tries - 1);
    hooks.schedule(() => {
      if (hooks.cancelled()) return;
      const ok = Math.random() >= failRate;
      if (ok) {
        results.push(true);
        hooks.log('OK', `请求 #${reqId} 成功（第 ${tries + 1} 次尝试）`);
        timeline.push({
          id: `r${reqId}`,
          text: `#${reqId} · 第 ${tries + 1} 次尝试成功`,
          tone: 'success',
        });
        hooks.setMetrics(metrics());
        hooks.setTimeline([...timeline]);
        nextRequest(reqId);
      } else if (tries < maxRetry) {
        retries += 1;
        const nextWait = backoff * 2 ** tries;
        hooks.log(
          'RETRY',
          `请求 #${reqId} 第 ${tries + 1} 次失败，${nextWait}ms 后重试（${tries + 1}/${maxRetry}）`,
        );
        timeline.push({
          id: `r${reqId}-${tries}`,
          text: `#${reqId} · 第 ${tries + 1} 次失败 → 退避 ${nextWait}ms`,
          tone: 'warning',
        });
        hooks.setMetrics(metrics());
        hooks.setTimeline([...timeline]);
        attempt(reqId, tries + 1);
      } else {
        results.push(false);
        hooks.log('ERROR', `请求 #${reqId} 重试 ${maxRetry} 次后仍失败`);
        timeline.push({ id: `r${reqId}`, text: `#${reqId} · 重试耗尽失败`, tone: 'error' });
        hooks.setMetrics(metrics());
        hooks.setTimeline([...timeline]);
        nextRequest(reqId);
      }
    }, wait);
  };

  attempt(1, 0);
}

/**
 * 失败分类场景表：固定顺序与固定错误（确定性 —— 重复运行结果稳定，BETE-26 T11）。
 * 8 个场景覆盖 ApiError 六类：http（401/404/500）、business、cancel、token、network、timeout。
 */
const FAILURE_SCENARIOS: readonly { label: string; error: ApiError }[] = [
  {
    label: 'HTTP 401',
    error: new ApiError({ kind: 'http', status: 401, message: 'unauthorized' }),
  },
  {
    label: 'HTTP 404',
    error: new ApiError({ kind: 'http', status: 404, message: 'not found' }),
  },
  {
    label: 'HTTP 500',
    error: new ApiError({ kind: 'http', status: 500, message: 'server error' }),
  },
  {
    label: '业务拒绝',
    error: new ApiError({ kind: 'business', code: 'E_BIZ_REJECT', message: '库存不足' }),
  },
  { label: '请求取消', error: new ApiError({ kind: 'cancel', message: 'request canceled' }) },
  {
    label: '凭证注入失败',
    error: new ApiError({ kind: 'token', message: 'token provider failed' }),
  },
  {
    label: '网络错误',
    error: new ApiError({ kind: 'network', code: 'ERR_NETWORK', message: 'network error' }),
  },
  {
    label: '请求超时',
    error: new ApiError({ kind: 'timeout', code: 'ECONNABORTED', message: 'request timeout' }),
  },
];

/** 策略拒绝原因（与 shouldRetryQuery 规则一一对应，日志可读）。 */
function denyReason(error: ApiError): string {
  switch (error.kind) {
    case 'http':
      return error.status === 401 ? '401 凭证失效' : `${error.status} 确定性失败`;
    case 'business':
      return '业务拒绝';
    case 'cancel':
      return '请求已取消';
    case 'token':
      return '凭证注入失败';
    default:
      return `${error.kind} 按策略不重试`;
  }
}

/** 放行原因（仅 5xx / network / timeout 会走到）。 */
function allowReason(error: ApiError): string {
  return error.kind === 'http' ? '5xx 瞬时故障' : `${error.kind} 瞬时故障`;
}

/**
 * 失败分类：固定场景表 + 真实 shouldRetryQuery 判定（BETE-26 T11 / AC-6、AC-7）。
 * 指标来源可追溯：分类来自 ApiError.kind，重试判定来自 QueryClient 同一函数，
 * 耗时来自 Date.now() 起止差值 —— 无随机，重复运行结果稳定。
 */
function runFailureClass(params: Record<string, number>, hooks: SimulateHooks): void {
  const maxRetry = params.maxRetry;
  const backoff = params.backoff;
  const delayMs = params.delay;
  const start = Date.now();
  const total = FAILURE_SCENARIOS.length;
  const timeline: TimelineEntry[] = [];
  let noRetry = 0;
  let recovered = 0;

  const metrics = (): ResultMetric[] => [
    { label: '已分类', value: `${noRetry + recovered}/${total}` },
    { label: '不重试', value: String(noRetry) },
    { label: '重试后成功', value: String(recovered) },
    { label: '总耗时', value: formatMs(Date.now() - start) },
  ];

  hooks.log(
    'INFO',
    `开始：${total} 个固定场景覆盖 ApiError 六类，最大重试 ${maxRetry}，退避基数 ${backoff}ms，尝试延迟 ${delayMs}ms（本地模拟，无网络请求）`,
  );
  hooks.setMetrics(metrics());

  const runScenario = (index: number) => {
    if (hooks.cancelled()) return;
    if (index >= total) {
      hooks.log(
        'INFO',
        `完成：${total} 个场景已分类，不重试 ${noRetry}，重试后成功 ${recovered}，总耗时 ${formatMs(Date.now() - start)}`,
      );
      hooks.finish(
        recovered === 0 ? 'failed' : 'partial',
        `分类 ${total} · 不重试 ${noRetry} · 重试后成功 ${recovered}`,
      );
      return;
    }

    const { label, error } = FAILURE_SCENARIOS[index];
    const id = index + 1;
    const detail = error.kind === 'http' ? `http ${error.status}` : error.kind;
    hooks.log('INFO', `场景 #${id}：${label} → ApiError(${detail})`);

    hooks.schedule(() => {
      if (hooks.cancelled()) return;
      // 首次尝试失败（固定场景，无随机）；failureCount=0 处做首次重试判定。
      const policyOk = shouldRetryQuery(0, error);
      const allowed = policyOk && maxRetry > 0;
      if (allowed) {
        const wait = backoff;
        hooks.log(
          'RETRY',
          `场景 #${id} 失败（${label}）→ shouldRetryQuery(0, error) 放行（${allowReason(error)}），退避 ${wait}ms 后第 2 次尝试`,
        );
        timeline.push({
          id: `f${id}-wait`,
          text: `场景 ${id} · ${label} · 可重试 → 退避 ${wait}ms`,
          tone: 'warning',
        });
        hooks.setMetrics(metrics());
        hooks.setTimeline([...timeline]);
        hooks.schedule(() => {
          if (hooks.cancelled()) return;
          recovered += 1;
          hooks.log('OK', `场景 #${id} 第 2 次尝试成功（${delayMs}ms）`);
          timeline.push({
            id: `f${id}-ok`,
            text: `场景 ${id} · ${label} · 重试后成功`,
            tone: 'success',
          });
          hooks.setMetrics(metrics());
          hooks.setTimeline([...timeline]);
          runScenario(index + 1);
        }, wait + delayMs);
      } else {
        noRetry += 1;
        const reason = policyOk
          ? `shouldRetryQuery 放行，但实验上限 maxRetry=${maxRetry} 截断`
          : `shouldRetryQuery 拒绝（${denyReason(error)}）`;
        hooks.log('ERROR', `场景 #${id} 失败（${label}）→ 不重试：${reason}`);
        timeline.push({
          id: `f${id}`,
          text: `场景 ${id} · ${label} · ${policyOk ? '上限截断' : '不重试'}`,
          tone: 'error',
        });
        hooks.setMetrics(metrics());
        hooks.setTimeline([...timeline]);
        runScenario(index + 1);
      }
    }, delayMs);
  };

  runScenario(0);
}

/** 重复渲染：真实 performance.now() 计数对比（套模板）。 */
function runRender(params: Record<string, number>, hooks: SimulateHooks): void {
  const updates = params.updates;
  const components = params.components;
  const timeline: TimelineEntry[] = [];

  hooks.log(
    'INFO',
    `对比渲染：${updates} 次更新 × ${components} 个组件（纯函数计数模拟，本地模拟，无网络请求）`,
  );
  hooks.setMetrics([
    { label: '未优化渲染', value: '—' },
    { label: '优化后渲染', value: '—' },
    { label: '未优化耗时', value: '—' },
    { label: '优化后耗时', value: '—' },
  ]);

  hooks.schedule(() => {
    if (hooks.cancelled()) return;
    const t0 = performance.now();
    let naive = 0;
    for (let u = 0; u < updates; u++) {
      for (let c = 0; c < components; c++) {
        naive += 1; // 模拟：每轮更新渲染全部组件
      }
    }
    const msNaive = performance.now() - t0;
    hooks.log('INFO', `未优化：${naive} 次渲染（${msNaive.toFixed(1)}ms）`);
    timeline.push({
      id: 'naive',
      text: `未优化 · ${naive} 次渲染 · ${msNaive.toFixed(1)}ms`,
      tone: 'info',
    });
    hooks.setMetrics([
      { label: '未优化渲染', value: String(naive) },
      { label: '优化后渲染', value: '—' },
      { label: '未优化耗时', value: `${msNaive.toFixed(1)}ms` },
      { label: '优化后耗时', value: '—' },
    ]);
    hooks.setTimeline([...timeline]);

    hooks.schedule(() => {
      if (hooks.cancelled()) return;
      const t1 = performance.now();
      let memo = components; // 首次全量渲染
      for (let u = 0; u < updates; u++) {
        memo += 1; // 假设每次仅 1 个组件变化（memo 生效）
      }
      const msMemo = performance.now() - t1;
      hooks.log(
        'OK',
        `优化后（假设每次仅 1 个组件变化）：${memo} 次渲染（${msMemo.toFixed(1)}ms）`,
      );
      timeline.push({
        id: 'memo',
        text: `优化后 · ${memo} 次渲染 · ${msMemo.toFixed(1)}ms`,
        tone: 'success',
      });
      hooks.setMetrics([
        { label: '未优化渲染', value: String(naive) },
        { label: '优化后渲染', value: String(memo) },
        { label: '未优化耗时', value: `${msNaive.toFixed(1)}ms` },
        { label: '优化后耗时', value: `${msMemo.toFixed(1)}ms` },
      ]);
      hooks.setTimeline([...timeline]);
      hooks.log('INFO', '渲染次数下降不等于体验提升，需结合 Profiler 与真实交互判断');
      hooks.finish('done', `渲染 ${naive} → ${memo} 次`);
    }, 30);
  }, 30);
}

/** 错误边界：故意触发异常 → 边界捕获（套模板 + 失败态演示）。 */
function runErrorBoundary(params: Record<string, number>, hooks: SimulateHooks): void {
  const delayMs = params.triggerDelay;
  const start = Date.now();
  const timeline: TimelineEntry[] = [
    { id: 'arm', text: '已武装：等待触发子组件渲染异常', tone: 'info' },
  ];

  const pendingMetrics = (caught: 0 | 1): ResultMetric[] => [
    { label: '异常触发', value: caught === 0 ? '0' : '1' },
    { label: '边界捕获', value: String(caught) },
    { label: '页面状态', value: '正常' },
    { label: '总耗时', value: formatMs(Date.now() - start) },
  ];

  hooks.log('INFO', `${delayMs}ms 后触发子组件渲染异常（本地模拟，无网络请求）`);
  hooks.setMetrics(pendingMetrics(0));
  hooks.setTimeline([...timeline]);

  hooks.schedule(() => {
    if (hooks.cancelled()) return;
    hooks.log('ERROR', '子组件渲染抛出：TypeError: demo.fail is not a function');
    timeline.push({ id: 'throw', text: '子组件渲染抛出 TypeError', tone: 'error' });
    hooks.setTimeline([...timeline]);
    hooks.setMetrics(pendingMetrics(0));

    hooks.schedule(() => {
      if (hooks.cancelled()) return;
      hooks.log('OK', 'Error Boundary 捕获异常，渲染局部 fallback（应用其余部分正常）');
      timeline.push({ id: 'caught', text: '边界捕获 · 局部 fallback 展示', tone: 'success' });
      hooks.setTimeline([...timeline]);
      hooks.setMetrics(pendingMetrics(1));
      hooks.finish('failed', '子组件异常已被 Error Boundary 捕获');
    }, 60);
  }, delayMs);
}

/** 图片加载：正常 / 慢加载 / 失效三态（套模板）。 */
function runImage(params: Record<string, number>, hooks: SimulateHooks): void {
  const normal = params.normalCount;
  const slow = params.slowDelay;
  const broken = params.brokenCount;
  const start = Date.now();
  const total = normal + 1 + broken;
  const timeline: TimelineEntry[] = [];
  let loaded = 0;
  let failed = 0;
  let pending = total;

  const metrics = (): ResultMetric[] => [
    { label: '图片总数', value: String(total) },
    { label: '加载成功', value: String(loaded) },
    { label: '加载失败', value: String(failed) },
    { label: '总耗时', value: formatMs(Date.now() - start) },
  ];

  const settle = (ok: boolean, entry: TimelineEntry, level: LogLevel, message: string): void => {
    if (hooks.cancelled()) return;
    if (ok) {
      loaded += 1;
    } else {
      failed += 1;
    }
    pending -= 1;
    hooks.log(level, message);
    timeline.push(entry);
    hooks.setMetrics(metrics());
    hooks.setTimeline([...timeline]);
    if (pending === 0) {
      hooks.log('INFO', `完成：成功 ${loaded}，失败 ${failed}，占位与兜底均已就位`);
      hooks.finish(
        failed === 0 ? 'done' : loaded === 0 ? 'failed' : 'partial',
        `成功 ${loaded}，失败 ${failed}`,
      );
    }
  };

  hooks.log(
    'INFO',
    `加载 ${normal} 张正常图 + 1 张慢图（${slow}ms）+ ${broken} 张失效图（本地模拟，无网络请求）`,
  );
  hooks.setMetrics(metrics());

  for (let i = 1; i <= normal; i++) {
    hooks.schedule(
      () =>
        settle(
          true,
          { id: `n${i}`, text: `正常图 #${i} · 加载完成`, tone: 'success' },
          'OK',
          `正常图 #${i} 加载完成（内联 SVG）`,
        ),
      40 + Math.random() * 80,
    );
  }
  hooks.schedule(
    () =>
      settle(
        true,
        { id: 'slow', text: `慢图 · 占位 ${slow}ms 后加载`, tone: 'warning' },
        'WARN',
        `慢图占位 ${slow}ms 后开始加载（避免布局抖动）`,
      ),
    slow,
  );
  for (let i = 1; i <= broken; i++) {
    hooks.schedule(
      () =>
        settle(
          false,
          { id: `b${i}`, text: `失效图 #${i} · 加载失败 → 兜底`, tone: 'error' },
          'ERROR',
          `失效图 #${i} 加载失败，展示兜底占位`,
        ),
      40 + Math.random() * 80,
    );
  }
}

/** 八类实验模拟器注册表（容器按 activeKey 取用）。 */
export const SIMULATORS: Record<ExperimentKey, SimulateFn> = {
  concurrency: runConcurrency,
  dedup: runDedup,
  cache: runCache,
  retry: runRetry,
  failureClass: runFailureClass,
  render: runRender,
  errorBoundary: runErrorBoundary,
  image: runImage,
};
