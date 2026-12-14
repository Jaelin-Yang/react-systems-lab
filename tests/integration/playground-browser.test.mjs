/**
 * BETE-23 / UI-07：Engineering Playground 浏览器行为实测（QA 维护，仅测试代码）。
 * 运行：npm test（node --test；headless Chrome + CDP，零新增依赖）。
 *
 * 与 playground.test.mjs（SSR 结构 + 源码级断言）互补，覆盖用户可见的交互闭环：
 *  - AC-4 运行 → 运行中（按钮/参数禁用 + 播报）→ 已完成（指标 + 日志）→ 重置（保留参数、清空结果与日志）；
 *  - AC-4 运行中停止 → 已停止（WARN 日志 + 播报）；跨实验 Tab 状态隔离；清空日志。
 *
 * 结果确定性：失败率参数改 0（done 必达）、延迟/次数调大保证能观察到运行中再点停止。
 *
 * 浏览器依赖：本机 Chrome（QA_CHROME_PATH 可覆盖）；缺失时浏览器组直接失败，
 * 不静默跳过（禁止伪称已测）。
 */
import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { QaBrowser, VIEWPORTS, openShellPage, waitFor } from '../helpers/cdp-client.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const BASE_URL = 'http://127.0.0.1:5276';

/** 等 Playground 页就绪：唯一 h1。 */
async function waitPlaygroundReady(session) {
  await waitFor(
    () =>
      session.evaluate(`document.querySelector('h1')?.textContent === 'Engineering Playground'`),
    { label: 'Playground h1 就绪' },
  );
}

/**
 * 真实鼠标点击元素中心（CDP Input 事件，非 JS .click()）。
 * 轮询直到中心点在视口内且 elementFromPoint 命中目标自身或其子孙/祖先。
 */
async function clickElement(session, finderJs) {
  const pos = await session.evaluate(`(async () => {
    const find = ${finderJs};
    for (let i = 0; i < 60; i += 1) {
      const el = find();
      if (el) {
        el.scrollIntoView({ block: 'center', inline: 'nearest' });
        const r = el.getBoundingClientRect();
        const x = r.left + r.width / 2;
        const y = r.top + r.height / 2;
        if (x >= 0 && x <= window.innerWidth && y >= 0 && y <= window.innerHeight) {
          const hit = document.elementFromPoint(x, y);
          if (hit && (el.contains(hit) || hit.contains(el))) return { x, y };
        }
      }
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    return null;
  })()`);
  assert.ok(pos, `待点击元素不存在、未进入视口或被遮挡：${finderJs}`);
  await session.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: pos.x, y: pos.y });
  await session.send('Input.dispatchMouseEvent', {
    type: 'mousePressed',
    x: pos.x,
    y: pos.y,
    button: 'left',
    clickCount: 1,
  });
  await session.send('Input.dispatchMouseEvent', {
    type: 'mouseReleased',
    x: pos.x,
    y: pos.y,
    button: 'left',
    clickCount: 1,
  });
}

/** 按可见文本定位按钮（antd 两字按钮会在 CJK 间插空格，先去空白）。 */
function buttonFinder(label) {
  return `() => [...document.querySelectorAll('button')]
    .find((b) => b.textContent.replace(/\\s+/g, '') === ${JSON.stringify(label)})`;
}

/** 按可见文本定位实验 Tab（role=tab）。 */
function tabFinder(label) {
  return `() => [...document.querySelectorAll('[role="tab"]')]
    .find((el) => el.textContent.replace(/\\s+/g, '').includes(${JSON.stringify(label)}))`;
}

/** 结果面板状态徽标文案（StatusTag，如「未运行」「已完成」）。 */
function statusBadge(session) {
  return session.evaluate(
    `document.querySelector('[aria-label="实验结果"] .ant-tag')?.textContent.replace(/\\s+/g, '') ?? null`,
  );
}

/** 运行播报（role="status"）。 */
function announcement(session) {
  return session.evaluate(`document.querySelector('p[role="status"]')?.textContent ?? ''`);
}

/** 按钮 disabled 状态（找不到返回 null）。 */
function buttonDisabled(session, label) {
  return session.evaluate(`(() => {
    const el = [...document.querySelectorAll('button')]
      .find((b) => b.textContent.replace(/\\s+/g, '') === ${JSON.stringify(label)});
    return el ? el.disabled : null;
  })()`);
}

/**
 * 设置参数控件（InputNumber：id 落在 input 或其包装元素上）。
 * 原生 value setter + input 事件触发 React 受控 onChange，再 blur 提交。
 */
async function setParam(session, paramId, value) {
  const ok = await session.evaluate(`(() => {
    const host = document.getElementById(${JSON.stringify(paramId)});
    if (!host) return false;
    const input = host.tagName === 'INPUT' ? host : host.querySelector('input');
    if (!input) return false;
    input.focus();
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
    setter.call(input, ${JSON.stringify(String(value))});
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.blur();
    return true;
  })()`);
  assert.ok(ok, `找不到参数输入框 #${paramId}`);
}

function paramValue(session, paramId) {
  return session.evaluate(`(() => {
    const host = document.getElementById(${JSON.stringify(paramId)});
    if (!host) return null;
    const input = host.tagName === 'INPUT' ? host : host.querySelector('input');
    return input ? input.value : null;
  })()`);
}

describe('UI-07 Playground 浏览器行为实测（headless Chrome + CDP）', () => {
  let browser = null;
  let session = null;
  let devServer = null;

  before(async () => {
    // 端口 5276：5273/5274（shell-acceptance）、5275（ui-regression）、5277（products-browser）已被占用。
    assert.ok(
      existsSync(join(root, 'node_modules', '.bin', 'vite')),
      'vite 可执行文件缺失（先 npm ci）',
    );
    devServer = spawn(
      join(root, 'node_modules', '.bin', 'vite'),
      ['--port', '5276', '--strictPort', '--bypass-lock'],
      { cwd: root, stdio: 'ignore' },
    );
    await waitFor(
      async () => {
        const res = await globalThis.fetch(`${BASE_URL}/`).catch(() => null);
        return Boolean(res && res.ok);
      },
      { timeoutMs: 60_000, label: 'vite dev (5276) 就绪' },
    );
    browser = await QaBrowser.launch();
    session = browser.session;
  });

  after(async () => {
    if (browser) await browser.close();
    if (devServer && devServer.exitCode === null) {
      devServer.kill('SIGTERM');
      await waitFor(() => devServer.exitCode !== null, {
        timeoutMs: 5_000,
        label: 'vite dev (5276) 退出',
      }).catch(() => devServer.kill('SIGKILL'));
    }
  });

  test(
    'AC-4: 运行 → 运行中 → 已完成 → 重置保留参数（行为实测）',
    { timeout: 120_000 },
    async () => {
      await openShellPage(session, BASE_URL, '/playground', VIEWPORTS.desktop1440);
      await waitPlaygroundReady(session);

      // 初始：未运行 + 停止禁用 + 空结果占位。
      assert.equal(await statusBadge(session), '未运行', '初始徽标应为未运行');
      assert.equal(await buttonDisabled(session, '停止'), true, '未运行时停止应禁用');
      assert.equal(await buttonDisabled(session, '运行'), false, '未运行时运行应可用');
      assert.ok(
        await session.evaluate(`document.body.textContent.includes('点击运行开始实验')`),
        '空结果占位缺失',
      );

      // 失败率改 0 → done 必达；延迟调 500ms → 有足够窗口观察「运行中」。
      await setParam(session, 'param-concurrency-failRate', 0);
      await setParam(session, 'param-concurrency-delay', 500);
      assert.equal(await paramValue(session, 'param-concurrency-failRate'), '0', '失败率未写入');
      assert.equal(await paramValue(session, 'param-concurrency-delay'), '500', '延迟未写入');

      await clickElement(session, buttonFinder('运行'));
      await waitFor(async () => (await announcement(session)).includes('并发控制 开始运行'), {
        label: '播报：并发控制 开始运行',
      });
      await waitFor(async () => (await statusBadge(session)) === '运行中', {
        label: '徽标：运行中',
      });
      assert.equal(await buttonDisabled(session, '运行'), true, '运行中运行应禁用');
      assert.equal(await buttonDisabled(session, '停止'), false, '运行中停止应可用');
      assert.equal(await buttonDisabled(session, '重置'), false, '运行中重置应可用');

      // 完成（failRate=0 → 已完成）。
      await waitFor(async () => (await statusBadge(session)) === '已完成', {
        timeoutMs: 30_000,
        label: '徽标：已完成',
      });
      assert.ok((await announcement(session)).includes('并发控制 运行结束'), '完成播报缺失');
      assert.ok(
        await session.evaluate(`document.body.textContent.includes('总耗时')`),
        '完成后指标区缺失（总耗时）',
      );
      // 日志正文是页面可见文本（CodeBlock 无 aria-label，用整页文本断言内容）。
      assert.ok(
        await session.evaluate(`document.body.textContent.includes('本地模拟，无网络请求')`),
        '日志缺少模拟标记（AC-6）',
      );
      assert.ok(
        await session.evaluate(`document.body.textContent.includes('全部完成')`),
        '完成日志缺失',
      );
      // 状态经完成播报触发重渲染，此处参数值读到的才是 React 状态（验证写入真实生效）。
      assert.equal(
        await paramValue(session, 'param-concurrency-failRate'),
        '0',
        '完成后失败率参数应回读为 0（状态写入生效）',
      );

      // 重置：结果与日志清空，参数保留。
      await clickElement(session, buttonFinder('重置'));
      await waitFor(async () => (await statusBadge(session)) === '未运行', {
        label: '重置后徽标：未运行',
      });
      assert.ok((await announcement(session)).includes('并发控制 已重置'), '重置播报缺失');
      assert.ok(
        await session.evaluate(`document.body.textContent.includes('暂无日志')`),
        '重置后日志应清空',
      );
      assert.ok(
        await session.evaluate(`document.body.textContent.includes('点击运行开始实验')`),
        '重置后应回到空结果占位',
      );
      assert.equal(
        await paramValue(session, 'param-concurrency-failRate'),
        '0',
        '重置应保留失败率参数',
      );
      assert.equal(
        await paramValue(session, 'param-concurrency-delay'),
        '500',
        '重置应保留延迟参数',
      );
      assert.equal(await buttonDisabled(session, '停止'), true, '重置后停止应重新禁用');
    },
  );

  test(
    'AC-4: 运行中停止 → 已停止；实验间状态隔离；清空日志（行为实测）',
    { timeout: 120_000 },
    async () => {
      await openShellPage(session, BASE_URL, '/playground', VIEWPORTS.desktop1440);
      await waitPlaygroundReady(session);

      // 拉长运行时长（40 次 × 500ms / 并发 3 ≈ 7s），保证能观察到运行中再停止。
      await setParam(session, 'param-concurrency-requests', 40);
      await setParam(session, 'param-concurrency-delay', 500);

      await clickElement(session, buttonFinder('运行'));
      await waitFor(async () => (await statusBadge(session)) === '运行中', {
        label: '徽标：运行中',
      });

      await clickElement(session, buttonFinder('停止'));
      await waitFor(async () => (await statusBadge(session)) === '已停止', {
        label: '徽标：已停止',
      });
      assert.ok((await announcement(session)).includes('并发控制 已停止'), '停止播报缺失');
      assert.ok(
        await session.evaluate(`document.body.textContent.includes('实验已手动停止')`),
        '停止应写入 WARN 日志',
      );
      assert.equal(await buttonDisabled(session, '停止'), true, '停止后停止按钮应禁用');
      assert.equal(await buttonDisabled(session, '运行'), false, '停止后运行应重新可用');

      // 切到另一实验：显示自己的「未运行」，不泄漏并发实验状态。
      await clickElement(session, tabFinder('请求去重'));
      await waitFor(async () => (await announcement(session)).includes('已切换到 请求去重'), {
        label: '播报：切换到请求去重',
      });
      assert.equal(await statusBadge(session), '未运行', '请求去重应为自己的未运行态');
      assert.ok(
        await session.evaluate(`document.body.textContent.includes('点击运行开始实验')`),
        '请求去重应显示自己的空占位',
      );

      // 切回：并发实验仍是已停止（状态按 activeKey 隔离）。
      await clickElement(session, tabFinder('并发控制'));
      await waitFor(async () => (await announcement(session)).includes('已切换到 并发控制'), {
        label: '播报：切回并发控制',
      });
      assert.equal(await statusBadge(session), '已停止', '切回后并发实验应保留已停止态');
      assert.ok(
        await session.evaluate(`document.body.textContent.includes('实验已手动停止')`),
        '切回后停止日志应保留',
      );

      // 清空日志：日志没了，状态不受影响。
      await clickElement(session, buttonFinder('清空'));
      await waitFor(() => session.evaluate(`document.body.textContent.includes('暂无日志')`), {
        label: '清空后暂无日志',
      });
      assert.equal(await statusBadge(session), '已停止', '清空日志不应改变实验状态');
    },
  );

  test(
    'AC-4: 运行中切走 → 他 Tab 未运行 → 切回仍在跑（状态隔离，行为实测）',
    { timeout: 120_000 },
    async () => {
      await openShellPage(session, BASE_URL, '/playground', VIEWPORTS.desktop1440);
      await waitPlaygroundReady(session);

      // 拉长运行时长（40 × 500ms / 并发 3 ≈ 7s），保证切 Tab 期间仍在跑。
      await setParam(session, 'param-concurrency-requests', 40);
      await setParam(session, 'param-concurrency-delay', 500);

      await clickElement(session, buttonFinder('运行'));
      await waitFor(async () => (await statusBadge(session)) === '运行中', {
        label: '徽标：运行中',
      });

      // 运行中切到另一实验：应显示自己的「未运行」空态，不泄漏并发实验的运行中。
      await clickElement(session, tabFinder('请求去重'));
      await waitFor(async () => (await announcement(session)).includes('已切换到 请求去重'), {
        label: '播报：切换到请求去重',
      });
      assert.equal(await statusBadge(session), '未运行', '请求去重应为自己的未运行态');
      assert.ok(
        await session.evaluate(`document.body.textContent.includes('点击运行开始实验')`),
        '请求去重应显示自己的空占位',
      );

      // 切回：并发实验应仍在运行中（运行定时器不受 Tab 切换影响）。
      await clickElement(session, tabFinder('并发控制'));
      await waitFor(async () => (await announcement(session)).includes('已切换到 并发控制'), {
        label: '播报：切回并发控制',
      });
      await waitFor(async () => (await statusBadge(session)) === '运行中', {
        label: '切回后徽标仍为运行中',
      });
      assert.equal(await buttonDisabled(session, '运行'), true, '运行中运行应禁用');
      assert.equal(await buttonDisabled(session, '停止'), false, '运行中停止应可用');
    },
  );

  test('AC-4: 图片加载 — 运行后破图行渲染兜底占位（行为实测）', { timeout: 120_000 }, async () => {
    await openShellPage(session, BASE_URL, '/playground', VIEWPORTS.desktop1440);
    await waitPlaygroundReady(session);

    await clickElement(session, tabFinder('图片加载'));
    await waitFor(async () => (await announcement(session)).includes('已切换到 图片加载'), {
      label: '播报：切换到图片加载',
    });

    // 默认失效图片 1 张（brokenCount=1）→ 破图 onError → 兜底占位文案渲染。
    await clickElement(session, buttonFinder('运行'));
    await waitFor(
      () => session.evaluate(`document.body.textContent.includes('加载失败 · 已切换兜底占位')`),
      { timeoutMs: 30_000, label: '破图兜底占位渲染' },
    );
  });
});
