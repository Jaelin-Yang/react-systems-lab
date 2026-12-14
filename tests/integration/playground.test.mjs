/**
 * BETE-23 / UI-07：Engineering Playground 实验工作区（wireframe §4 / plan §12.5）。
 *  - AC-4：七类实验共享同一模板（说明 / 参数 / 操作 / 结果 / 日志 / 结论），
 *    运行中 / 已完成 / 部分失败 / 失败 / 已停止 / 未运行 状态分支，操作接线；
 *  - 状态隔离：按 activeKey 渲染各自 run，容器按实验键存储（源码级）；
 *  - AC-6：本地模拟标记，features/playground 不 import mock 文件；
 *  - 窄屏：双栏→堆叠、按钮满宽纵排、指标 2×2（源码级 less 断言）。
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { URL } from 'node:url';
import { createElement } from 'react';
import { renderToString } from '../helpers/render.mjs';
import PlaygroundPage from '@/features/playground/PlaygroundPage';
import PlaygroundView from '@/features/playground/PlaygroundView';
import { EXPERIMENTS, createInitialRuns } from '@/features/playground/experiments';

const PLAYGROUND_SRC = new URL('../../src/features/playground/', import.meta.url);

function readSource(file) {
  return readFileSync(new URL(file, PLAYGROUND_SRC), 'utf8');
}

function countH1(html) {
  return (html.match(/<h1[\s>]/g) ?? []).length;
}

function count(html, pattern) {
  return (html.match(pattern) ?? []).length;
}

/** 抽出全部 button 块（SSR 字符串）。 */
function buttonBlocks(html) {
  return html.match(/<button[\s\S]*?<\/button>/g) ?? [];
}

/** 按钮可见文本（去标签、去空白，兼容 antd 两字按钮插空格）。 */
function buttonLabel(block) {
  return block.replace(/<[^>]*>/g, '').replace(/\s+/g, '');
}

function findButton(html, label) {
  return buttonBlocks(html).find((block) => buttonLabel(block).includes(label));
}

/** React SSR 文本节点会转义 &<>"' — 用同一套规则还原后再比对原文。 */
function escapeHtml(text) {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;');
}

function noop() {}

const IDLE = createInitialRuns();

function renderView(activeKey, run = IDLE[activeKey], extra = {}) {
  return renderToString(
    createElement(PlaygroundView, {
      activeKey,
      onTabChange: noop,
      run,
      onParamChange: noop,
      onRun: noop,
      onStop: noop,
      onReset: noop,
      onClearLogs: noop,
      announcement: '',
      ...extra,
    }),
  );
}

/** 并发实验「已完成」夹具（真实来源：模拟计时 + 明确模拟标记）。 */
const CONCURRENCY_DONE = {
  status: 'done',
  params: { concurrency: 3, requests: 12, delay: 120, failRate: 20 },
  metrics: [
    { label: '总耗时', value: '512ms' },
    { label: '平均耗时', value: '118ms' },
    { label: '成功率', value: '92%' },
    { label: '请求数', value: '12/12' },
  ],
  timeline: [
    { id: 'req-1', text: '#1 · 117ms · 成功', tone: 'success' },
    { id: 'req-2', text: '#2 · 130ms · 失败', tone: 'error' },
  ],
  logs: [
    { time: '12:03:01.123', level: 'INFO', message: '发起请求 #1' },
    { time: '12:03:01.240', level: 'OK', message: '请求 #1 完成（117ms）' },
    { time: '12:03:01.241', level: 'ERROR', message: '请求 #2 失败（模拟 500）' },
  ],
};

test('AC-4: 七类实验共享同一工作区模板（说明/参数/操作/结果/日志/结论）', () => {
  const first = renderView('concurrency');
  assert.equal(countH1(first), 1, '应有且仅有一个 h1');
  assert.match(first, /<h1[^>]*>Engineering Playground<\/h1>/, '页头标题缺失');
  assert.equal(count(first, /role="tab"/g), 7, '应有 7 个实验 Tab');
  for (const def of EXPERIMENTS) {
    assert.ok(first.includes(def.label), `Tab 标签「${def.label}」缺失`);
  }
  assert.ok(first.includes('本地模拟 · 无网络请求'), 'AC-6 页头模拟标记缺失');

  for (const def of EXPERIMENTS) {
    const html = renderView(def.key);
    assert.equal(countH1(html), 1, `${def.label}: h1 应唯一`);
    assert.ok(html.includes(escapeHtml(def.goal)), `${def.label}: 实验目标缺失`);
    assert.ok(html.includes(escapeHtml(def.prereq)), `${def.label}: 前置条件缺失`);
    assert.ok(html.includes('参数控制'), `${def.label}: 参数控制区缺失`);
    for (const param of def.params) {
      assert.ok(html.includes(param.label), `${def.label}: 参数「${param.label}」缺失`);
    }
    for (const action of ['运行', '停止', '重置']) {
      assert.ok(findButton(html, action), `${def.label}: 缺少「${action}」按钮`);
    }
    assert.ok(html.includes('点击运行开始实验'), `${def.label}: 空结果占位缺失`);
    assert.ok(html.includes('运行日志（时间升序）'), `${def.label}: 日志面板标题缺失`);
    assert.ok(html.includes('结论与注意事项'), `${def.label}: 结论 Collapse 缺失`);
    assert.ok(html.includes(escapeHtml(def.conclusion)), `${def.label}: 结论正文缺失`);
    assert.ok(html.includes('原理说明（代码示例）'), `${def.label}: 原理 Collapse 缺失`);
    assert.ok(html.includes('未运行'), `${def.label}: 状态徽标缺失`);
  }
});

test('AC-4: 状态分支 — 运行中 / 已完成 / 部分失败 / 失败 / 已停止 / 未运行', () => {
  const running = renderView('concurrency', { ...IDLE.concurrency, status: 'running' });
  assert.ok(running.includes('运行中'), '运行中徽标缺失');
  assert.match(running, /ant-skeleton/, '运行中应有指标占位骨架（wireframe §4）');
  const runBtn = findButton(running, '运行');
  assert.ok(runBtn, '运行按钮缺失');
  assert.match(runBtn, /disabled/, '运行中运行按钮应禁用');
  assert.match(runBtn, /ant-btn-loading/, '运行中运行按钮应 loading');
  const stopBtn = findButton(running, '停止');
  assert.ok(stopBtn, '停止按钮缺失');
  assert.doesNotMatch(stopBtn, /disabled/, '运行中停止应可用');
  assert.ok(!running.includes('点击运行开始实验'), '运行中不应显示空占位');

  const done = renderView('concurrency', CONCURRENCY_DONE);
  assert.ok(done.includes('已完成'), '已完成徽标缺失');
  assert.ok(done.includes('512ms') && done.includes('92%'), '指标值缺失');
  assert.ok(done.includes('#1 · 117ms · 成功'), '时间线条目缺失');
  assert.ok(done.includes('12:03:01.123'), '日志时间戳缺失');
  assert.ok(done.includes('模拟 500'), '日志正文缺失');

  const partial = renderView('retry', {
    ...IDLE.retry,
    status: 'partial',
    metrics: [
      { label: '请求数', value: '6/6' },
      { label: '重试次数', value: '4' },
      { label: '成功率', value: '67%' },
      { label: '总耗时', value: '1.2s' },
    ],
    timeline: [{ id: 'r1', text: '#1 · 第 3 次失败 → 退避 400ms', tone: 'warning' }],
    logs: [
      { time: '12:04:00.001', level: 'RETRY', message: '请求 #1 第 3 次失败，400ms 后重试（3/3）' },
    ],
  });
  assert.ok(partial.includes('部分失败'), '部分失败徽标缺失');
  assert.ok(partial.includes('67%'), '部分失败应展示指标');
  assert.ok(partial.includes('退避 400ms'), '重试时间线缺失');

  const failed = renderView('errorBoundary', {
    ...IDLE.errorBoundary,
    status: 'failed',
    timeline: [
      { id: 'throw', text: '子组件渲染抛出 TypeError', tone: 'error' },
      { id: 'caught', text: '边界捕获 · 局部 fallback 展示', tone: 'success' },
    ],
    logs: [
      { time: '12:05:00.100', level: 'ERROR', message: '子组件渲染抛出：TypeError' },
      { time: '12:05:00.160', level: 'OK', message: 'Error Boundary 捕获异常' },
    ],
  });
  assert.ok(failed.includes('失败'), '失败徽标缺失');
  assert.ok(failed.includes('子组件异常已被 Error Boundary 捕获'), '失败态提示（failNote）缺失');

  const stopped = renderView('concurrency', {
    ...CONCURRENCY_DONE,
    status: 'stopped',
    logs: [
      ...CONCURRENCY_DONE.logs,
      { time: '12:03:02.000', level: 'WARN', message: '实验已手动停止' },
    ],
  });
  assert.ok(stopped.includes('已停止'), '已停止徽标缺失');
  assert.ok(stopped.includes('实验已手动停止'), '停止日志应保留');
  assert.ok(stopped.includes('512ms'), '停止应保留已产生结果');

  const idle = renderView('dedup');
  assert.ok(idle.includes('未运行'), '未运行徽标缺失');
  assert.ok(idle.includes('点击运行开始实验'), '空结果占位缺失');
  const idleStop = findButton(idle, '停止');
  assert.ok(idleStop, '停止按钮缺失');
  assert.match(idleStop, /disabled/, '未运行时停止应禁用');
  const idleRun = findButton(idle, '运行');
  assert.ok(idleRun, '运行按钮缺失');
  assert.doesNotMatch(idleRun, /disabled/, '未运行时运行应可用');
  const idleReset = findButton(idle, '重置');
  assert.ok(idleReset, '重置按钮缺失');
  assert.doesNotMatch(idleReset, /disabled/, '重置应始终可用');
});

test('AC-4: 运行/停止/重置/清空操作接线 + 停止写日志 + 重置保留参数（源码级）', () => {
  const page = readSource('PlaygroundPage.tsx');
  assert.ok(page.includes('Record<ExperimentKey, ExperimentRunState>'), '状态应按实验键隔离存储');
  assert.ok(page.includes('SIMULATORS[key](params, hooks)'), '运行应调用对应实验模拟器');
  assert.ok(page.includes("status: 'stopped'"), '停止应写入 stopped 状态');
  assert.ok(page.includes("status: 'idle'"), '重置应写回 idle 状态');
  assert.ok(page.includes("level: 'WARN'"), '停止应追加 WARN 日志');
  assert.ok(page.includes('实验已手动停止'), '停止日志文案缺失');
  assert.ok(page.includes('logs: []'), '重置 / 清空应清空日志');

  const reset =
    page.match(/const handleReset[\s\S]*?\}, \[activeKey, clearTimers(?:, announce)?\]\);/)?.[0] ??
    '';
  assert.ok(reset.includes("status: 'idle'"), 'handleReset 应写回 idle');
  assert.ok(!reset.includes('params'), '重置应保留参数（线框：清空结果与日志）');

  const view = readSource('PlaygroundView.tsx');
  assert.ok(view.includes('onClick={onRun}'), '运行按钮未接线');
  assert.ok(view.includes('onClick={onStop}'), '停止按钮未接线');
  assert.ok(view.includes('onClick={onReset}'), '重置按钮未接线');
  assert.ok(view.includes('onClick={onClearLogs}'), '清空日志未接线');
  assert.ok(view.includes('disabled={isRunning}'), '运行中应禁用参数控件与运行按钮');
  assert.ok(view.includes('disabled={!isRunning}'), '非运行中应禁用停止按钮');
});

test('AC-4: 实验状态隔离 — 切换实验展示各自状态', () => {
  const concurrency = renderView('concurrency', CONCURRENCY_DONE);
  const retryIdle = renderView('retry');
  assert.ok(concurrency.includes('512ms'), '并发实验应展示自己的指标');
  assert.ok(!retryIdle.includes('512ms'), 'retry 不应展示并发实验的指标');
  assert.ok(retryIdle.includes('最大重试'), 'retry 应渲染自己的参数');
  assert.ok(!concurrency.includes('最大重试'), '并发实验不应渲染 retry 的参数');
  assert.ok(retryIdle.includes('点击运行开始实验'), 'retry 未运行应显示空占位');
  assert.ok(!concurrency.includes('点击运行开始实验'), '有结果的实验不应显示空占位');

  const page = readSource('PlaygroundPage.tsx');
  assert.ok(page.includes('runs[activeKey]'), '容器应按 activeKey 取状态');
  assert.ok(page.includes('genRef'), '应有代际号防止陈旧模拟器写入');
});

test('AC-4: 日志面板 — 时间升序 + 级别前缀 + 复制/清空（头部先复制后清空）', () => {
  const html = renderView('concurrency', CONCURRENCY_DONE);
  assert.ok(html.includes('运行日志（时间升序）'), '日志标题缺失');
  assert.ok(html.includes('复制'), '复制按钮缺失');
  assert.ok(html.includes('清空'), '清空按钮缺失');
  assert.ok(
    html.indexOf('复制') < html.indexOf('清空'),
    '头部应为 wireframe 的 [复制] [清空] 顺序',
  );
  assert.ok(html.indexOf('12:03:01.123') < html.indexOf('12:03:01.241'), '日志应按时间升序');
  assert.match(html, /class="level levelError"/, 'ERROR 级别语义色类缺失');
  assert.ok(html.includes('>ERROR<'), '级别文字前缀缺失');
});

test('AC-4: 运行播报 role="status"（aria-live，spec §6）', () => {
  const html = renderView('concurrency', IDLE.concurrency, {
    announcement: '并发控制 开始运行',
  });
  assert.match(html, /role="status"/, '播报区应为 role="status"');
  assert.ok(html.includes('并发控制 开始运行'), '播报内容缺失');
  const pageHtml = renderToString(createElement(PlaygroundPage));
  assert.match(pageHtml, /role="status"/, '整页播报区缺失');
});

test('AC-4: 图片实验 — 三态图片栅格（正常/慢/失效，无网络依赖）', () => {
  const html = renderView('image', {
    ...IDLE.image,
    status: 'running',
    metrics: [
      { label: '图片总数', value: '4' },
      { label: '加载成功', value: '3' },
    ],
  });
  assert.ok(html.includes('正常图片 #1'), '正常图卡片缺失');
  assert.ok(html.includes('慢加载图片'), '慢图卡片缺失');
  assert.ok(html.includes('失效图片 #1'), '失效图卡片缺失');
  assert.ok(html.includes('慢加载占位'), '慢图应先展示占位');
  assert.ok(html.includes('data:image/svg+xml'), '正常图应为内联 data URI（无网络）');
  assert.ok(html.includes('not-valid-base64'), '失效图应为必定失败的本地地址');
});

test('AC-6: 本地模拟标记 + features/playground 不 import mock 文件', () => {
  const files = [
    'PlaygroundPage.tsx',
    'PlaygroundView.tsx',
    'simulate.ts',
    'experiments.ts',
    'ExperimentImage.tsx',
  ];
  for (const file of files) {
    const source = readSource(file);
    const imports = source.match(/^import[\s\S]*?from\s+['"][^'"]+['"];?$/gm) ?? [];
    for (const statement of imports) {
      assert.ok(!/mock/i.test(statement), `${file} 不应 import mock：${statement}`);
    }
  }
  const view = readSource('PlaygroundView.tsx');
  assert.ok(view.includes('本地模拟 · 无网络请求'), '页头模拟标记缺失');
  const sim = readSource('simulate.ts');
  const marks = sim.match(/本地模拟，无网络请求/g) ?? [];
  assert.ok(marks.length >= 7, `每个模拟器应有模拟标记日志，实际 ${marks.length}`);
  const page = readSource('PlaygroundPage.tsx');
  assert.ok(page.includes('本地模拟，无网络请求'), '运行开始日志应带模拟标记');
});

test('AC-4: 窄屏可用 — 双栏堆叠 / 按钮满宽纵排 / 指标 2×2（源码级）', () => {
  const view = readSource('PlaygroundView.tsx');
  assert.ok(view.includes('block={isMobile}'), '移动操作按钮应 block 满宽');
  const viewLess = readSource('PlaygroundView.module.less');
  assert.match(
    viewLess,
    /grid-template-columns:\s*300px minmax\(0, 1fr\)/,
    '桌面双栏（控制区 300px）缺失',
  );
  assert.match(
    viewLess,
    /@media \(max-width: 1023px\)[\s\S]*?grid-template-columns:\s*minmax\(0, 1fr\)/,
    '窄屏工作区应堆叠为单列',
  );
  assert.match(
    viewLess,
    /@media \(max-width: 767px\)[\s\S]*?flex-direction:\s*column/,
    '移动操作按钮应纵排',
  );
  const resultLess = readFileSync(
    new URL('../../src/components/ResultPanel/ResultPanel.module.less', import.meta.url),
    'utf8',
  );
  assert.match(
    resultLess,
    /@media \(max-width: 767px\)[\s\S]*?repeat\(2,\s*minmax\(0, 1fr\)\)/,
    '移动指标应 2×2 网格',
  );
});
