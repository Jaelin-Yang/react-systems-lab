/**
 * BETE-33 T28：L1 关键流程端到端串联（按裁定 3b 路线，headless Chrome + CDP，零新增依赖）。
 * 运行：npm test（node --test；Mock API = vite dev 浏览器内 MSW 拦截，不依赖真实后端）。
 *
 * L1 关键流程（六条主干，用户 CRUD 拆三步串联在同一会话）：
 *  1. 打开 Dashboard（干净环境：openShellPage 清 localStorage 后重载）
 *  2. 搜索用户（防抖过滤）
 *  3. 新增用户 → 4. 编辑用户 → 5. 删除用户（同一 qa_t28 对象，状态跨步延续）
 *  6. 修改系统偏好（Switch 即时生效 + aria-live 播报）
 *  7. 触发 Playground 实验（运行 → 已完成）
 *
 * 失败诊断（AC-3）：每步经 step() 包裹，断言失败即 CDP 截图落盘
 * test-results/critical-flows/<step>-<ts>.png，并把路径写进错误信息；
 * 另有截图能力实测用例（落盘且非空）。
 *
 * 性能（spec 风险条目）：单 vite dev 实例（5279）+ 单浏览器会话串联全部流程，
 * 不叠加多份服务器/浏览器的串行启动成本。
 *
 * 反 flaky（BETE-33 T28 实测）：启动前等既有浏览器套件（5273–5278）全部退出。
 * 全量并行时本套件若与它们叠加成 6 份 vite+Chrome，会把无关计时用例挤出边界
 * （health 760ms>600ms、ui-regression 导航竞态，两次门禁各挂 1 例）；
 * 垫底串行后并发峰值回到基线 5 份。独立运行无对端时探测超时即照常启动。
 *
 * 浏览器依赖：本机 Chrome（QA_CHROME_PATH 可覆盖）；缺失时直接失败，不静默跳过。
 */
import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { existsSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import {
  QaBrowser,
  VIEWPORTS,
  captureScreenshot,
  openShellPage,
  waitFor,
} from '../helpers/cdp-client.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
// 端口 5279：5273/5274（shell-acceptance）、5275（ui-regression）、5276（playground）、
// 5277（products）、5278（users）已被占用。
const BASE_URL = 'http://127.0.0.1:5279';
const SHOT_DIR = join(root, 'test-results', 'critical-flows');
/** 既有浏览器套件的 dev server 端口（5273/5274 shell-acceptance、5275 ui-regression、
 *  5276 playground、5277 products、5278 users）；5279 为本套件自占。 */
const PEER_PORTS = [5273, 5274, 5275, 5276, 5277, 5278];

let session = null; // step() 失败截图需要当前会话

/** 对端 dev server 是否在监听。 */
async function peerPortOpen(port) {
  try {
    const res = await globalThis.fetch(`http://127.0.0.1:${port}/`, {
      signal: globalThis.AbortSignal.timeout(1_000),
    });
    return res.ok;
  } catch {
    return false;
  }
}

/**
 * 等既有浏览器套件全部退出后再启动本套件（反 flaky，见文件头注释）。
 * 两阶段：先确认对端已出现（并行套件确实在跑），再等全部关闭；
 * 关闭判定需连续 3 次全关，防 shell-acceptance 5273→5274 换手空档误判。
 * 独立运行（对端从未出现）或等待超时 → 照常启动，不阻塞过滤执行。
 */
async function waitForPeerServersFinish() {
  const appearDeadline = Date.now() + 10_000;
  let sawPeer = false;
  while (Date.now() < appearDeadline) {
    if ((await Promise.all(PEER_PORTS.map(peerPortOpen))).some(Boolean)) {
      sawPeer = true;
      break;
    }
    await delay(500);
  }
  if (!sawPeer) return; // 独立运行：没有对端，直接启动
  globalThis.console.log('[critical-flows] 检测到对端浏览器套件（5273–5278），等待其全部退出…');

  const finishDeadline = Date.now() + 300_000;
  let closedStreak = 0;
  while (Date.now() < finishDeadline) {
    const opens = await Promise.all(PEER_PORTS.map(peerPortOpen));
    if (opens.every((open) => !open)) {
      closedStreak += 1;
      if (closedStreak >= 3) return; // 对端全部退出，可以启动
    } else {
      closedStreak = 0;
    }
    await delay(1_000);
  }
  // 超时兜底：照常启动（宁可回到并行也不让套件卡死）
  globalThis.console.log('[critical-flows] 等待对端退出超时（300s），照常启动本套件');
}

/** 等 Dashboard 就绪：唯一 h1 + 统计卡落地（骨架 role=status 消失）。 */
async function waitDashboardReady() {
  await waitFor(
    () => session.evaluate(`document.querySelector('h1')?.textContent === 'Dashboard'`),
    {
      label: 'Dashboard h1 就绪',
    },
  );
  await waitFor(() => session.evaluate(`document.body.textContent.includes('用户数')`), {
    label: 'Dashboard 统计卡就绪（用户数落地）',
  });
}

/** 等用户页就绪：唯一 h1 + 表格首行（首屏骨架 400ms 后转就绪）。 */
async function waitUsersReady() {
  await waitFor(
    () => session.evaluate(`document.querySelector('h1')?.textContent === '用户管理'`),
    { label: '用户页 h1 就绪' },
  );
  await waitFor(
    () => session.evaluate(`document.querySelector('.ant-table-tbody tr td') !== null`),
    { label: '用户表格就绪（骨架转就绪）' },
  );
}

/** 等 Playground 页就绪：唯一 h1。 */
async function waitPlaygroundReady() {
  await waitFor(
    () =>
      session.evaluate(`document.querySelector('h1')?.textContent === 'Engineering Playground'`),
    { label: 'Playground h1 就绪' },
  );
}

/**
 * 关键流程分步执行器：失败即截图诊断物（AC-3），并把落盘路径写进错误信息。
 * 截图本身失败不掩盖原始断言错误（只追加说明）。
 */
async function step(name, fn) {
  try {
    return await fn();
  } catch (error) {
    const file = join(SHOT_DIR, `${name.replace(/[^a-zA-Z0-9]+/g, '-')}-${Date.now()}.png`);
    try {
      const saved = await captureScreenshot(session, file);
      error.message = `${error.message}；失败截图：${saved}`;
    } catch {
      error.message = `${error.message}；失败截图也未成功（截图能力不可用）`;
    }
    throw error;
  }
}

/**
 * 真实鼠标点击元素中心（CDP Input 事件，非 JS .click()）。
 * 轮询直到目标可点且坐标稳定（防入场动画/退场遮罩导致误点，同 users-browser）。
 *
 * 反 flaky（BETE-33 打回，AC-3）：弹窗入场动画的 transform 可能在坐标采样之后、
 * press/release 派发期间才落位（负载下 rAF 停顿会拉长采样到的「动画前全尺寸」窗口）——
 * press 命中按钮、release 命中弹窗容器时，Chrome 把 click 派给最近公共祖先
 * （无处理器），表现为「提交后弹窗不关」且无报错。故派发前装 click 探针：
 * 仅当 click 真正落在目标自身或其子节点上才返回；落在祖先或未触发则重采样重试，
 * 有限次仍不命中才断言失败。目标在点击后消失（如提交成功关窗）视为已生效。
 * 探针只验证落点、不验证业务结果——应用层问题仍由后续 waitFor 断言暴露。
 */
async function clickElement(finderJs) {
  const MAX_ATTEMPTS = 5;
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt += 1) {
    const pos = await session.evaluate(`(async () => {
      const find = ${finderJs};
      let prev = null;
      for (let i = 0; i < 60; i += 1) {
        const el = find();
        if (el) {
          el.scrollIntoView({ block: 'center', inline: 'nearest' });
          const r = el.getBoundingClientRect();
          const x = r.left + r.width / 2;
          const y = r.top + r.height / 2;
          if (x >= 0 && x <= window.innerWidth && y >= 0 && y <= window.innerHeight) {
            const hit = document.elementFromPoint(x, y);
            if (hit && (el.contains(hit) || hit.contains(el))) {
              const key = x.toFixed(1) + ',' + y.toFixed(1);
              if (prev === key) return { x, y };
              prev = key;
            } else {
              prev = null;
            }
          } else {
            prev = null;
          }
        } else {
          prev = null;
        }
        await new Promise((resolve) => setTimeout(resolve, 100));
      }
      return null;
    })()`);
    assert.ok(pos, `待点击元素不存在、未进入视口或被遮挡：${finderJs}`);
    // click 探针：document 捕获阶段记录真实落到 DOM 上的 click 目标。
    await session.evaluate(`(() => {
      if (typeof window.__clickProbeOff === 'function') window.__clickProbeOff();
      window.__clickProbe = [];
      const on = (e) => {
        if (e.target instanceof Element) window.__clickProbe.push(e.target);
      };
      document.addEventListener('click', on, { capture: true });
      window.__clickProbeOff = () => document.removeEventListener('click', on, { capture: true });
    })()`);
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
    const landed = await session.evaluate(`(() => {
      const hits = window.__clickProbe ?? [];
      if (typeof window.__clickProbeOff === 'function') window.__clickProbeOff();
      window.__clickProbeOff = undefined;
      window.__clickProbe = [];
      const el = (${finderJs})();
      if (!el) return hits.length > 0; // 点击后目标已消失（如提交成功关窗）→ 已生效
      // 严格命中：必须落在目标自身或其子节点；落在祖先（弹窗容器）即为丢点击
      return hits.some((t) => t === el || el.contains(t));
    })()`);
    if (landed) return;
  }
  assert.fail(
    `点击未命中目标（连续 ${MAX_ATTEMPTS} 次 click 落点不在元素上，疑似动画竞态）：${finderJs}`,
  );
}

/** Shell 主导航链接定位（SPA 内导航，不整页刷新）。 */
function navLinkFinder(path) {
  return `() => document.querySelector('nav[aria-label="主导航"] a[href=${JSON.stringify(path)}]')`;
}

/** 页面级按钮定位（可见文本去空白全等）。 */
function buttonFinder(label) {
  return `() => [...document.querySelectorAll('button')]
    .find((b) => b.textContent.replace(/\\s+/g, '') === ${JSON.stringify(label)})`;
}

/** 可见弹窗内的按钮定位（ConfirmDialog 不销毁、退场后元素滞留，必须过滤可见性）。 */
function modalButtonFinder(label) {
  return `() => [...document.querySelectorAll('.ant-modal button')]
    .filter((b) => b.getClientRects().length > 0)
    .find((b) => b.textContent.replace(/\\s+/g, '') === ${JSON.stringify(label)})`;
}

/** 当前是否存在可见弹窗。 */
function hasVisibleModal() {
  return session.evaluate(
    `[...document.querySelectorAll('.ant-modal')].some((el) => el.getClientRects().length > 0)`,
  );
}

/** 可见弹窗的文本（无可见弹窗返回 null）。 */
function visibleModalText() {
  return session.evaluate(`(() => {
    const m = [...document.querySelectorAll('.ant-modal')]
      .find((el) => el.getClientRects().length > 0);
    return m ? m.textContent : null;
  })()`);
}

/** 原生 value setter 触发 React 受控输入（input 事件冒泡）；返回输入后的即时快照。 */
async function typeInto(ariaLabel, text) {
  const snap = await session.evaluate(`(() => {
    const input = document.querySelector('input[aria-label=${JSON.stringify(ariaLabel)}]');
    if (!input) return null;
    input.focus();
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
    setter.call(input, ${JSON.stringify(text)});
    input.dispatchEvent(new Event('input', { bubbles: true }));
    return {
      value: input.value,
      totalText: document.body.textContent.match(/共\\s*\\d+\\s*条/)?.[0] ?? '',
    };
  })()`);
  assert.ok(snap, `找不到输入框 aria-label=${ariaLabel}`);
  return snap;
}

/** 按 placeholder 定位输入并写入（表单弹窗字段无 aria-label）。 */
async function typeIntoPlaceholder(placeholder, text) {
  const ok = await session.evaluate(`(() => {
    const input = document.querySelector('input[placeholder=${JSON.stringify(placeholder)}]');
    if (!input) return false;
    input.focus();
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
    setter.call(input, ${JSON.stringify(text)});
    input.dispatchEvent(new Event('input', { bubbles: true }));
    return true;
  })()`);
  assert.ok(ok, `找不到输入框 placeholder=${placeholder}`);
}

/** aria-live 播报区是否含指定文案。 */
function announcementIncludes(text) {
  return session.evaluate(
    `[...document.querySelectorAll('[aria-live="polite"]')]
      .some((el) => el.textContent.includes(${JSON.stringify(text)}))`,
  );
}

/**
 * 设置 Playground 参数（InputNumber：id 落在 input 或其包装元素上）。
 * 原生 value setter + input 事件触发 React 受控 onChange，再 blur 提交。
 */
async function setParam(paramId, value) {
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

describe('BETE-33 T28 L1 关键流程串联（headless Chrome + CDP，端口 5279）', () => {
  let browser = null;
  let devServer = null;

  before(async () => {
    assert.ok(
      existsSync(join(root, 'node_modules', '.bin', 'vite')),
      'vite 可执行文件缺失（先 npm ci）',
    );
    await waitForPeerServersFinish(); // 反 flaky：等 5273–5278 退出，峰值回到基线
    devServer = spawn(
      join(root, 'node_modules', '.bin', 'vite'),
      ['--port', '5279', '--strictPort', '--bypass-lock'],
      { cwd: root, stdio: 'ignore' },
    );
    await waitFor(
      async () => {
        const res = await globalThis.fetch(`${BASE_URL}/`).catch(() => null);
        return Boolean(res && res.ok);
      },
      { timeoutMs: 60_000, label: 'vite dev (5279) 就绪' },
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
        label: 'vite dev (5279) 退出',
      }).catch(() => devServer.kill('SIGKILL'));
    }
  });

  test(
    'AC-3: L1 关键流程串联 — Dashboard→搜用户→增/改/删→改偏好→Playground（干净环境 + Mock API）',
    { timeout: 300_000 },
    async () => {
      // ── 1. 打开 Dashboard（干净环境：清 localStorage 后重载） ──
      await step('1-open-dashboard', async () => {
        await openShellPage(session, BASE_URL, '/', VIEWPORTS.desktop1440);
        await waitDashboardReady();
      });

      // ── 2. 搜索用户（SPA 导航 + 防抖过滤） ──
      await step('2-search-users', async () => {
        await clickElement(navLinkFinder('/users'));
        await waitUsersReady();
        assert.match(
          await session.evaluate(`document.body.textContent`),
          /共 12 条/,
          '初始应为全量 12 条',
        );
        await typeInto('搜索用户名或邮箱', '郑十');
        await waitFor(() => session.evaluate(`document.body.textContent.includes('共 1 条')`), {
          label: '防抖后过滤生效（共 1 条）',
        });
        const tbody = await session.evaluate(
          `document.querySelector('.ant-table-tbody')?.textContent ?? ''`,
        );
        assert.ok(tbody.includes('郑十'), '搜索结果应含郑十');
        assert.ok(!tbody.includes('张三'), '搜索结果不应含张三');
        // 清空关键词恢复全量，为新增步骤铺底。
        await typeInto('搜索用户名或邮箱', '');
        await waitFor(() => session.evaluate(`document.body.textContent.includes('共 12 条')`), {
          label: '清空搜索恢复 12 条',
        });
      });

      // ── 3. 新增用户 ──
      await step('3-create-user', async () => {
        await clickElement(buttonFinder('新增用户'));
        await waitFor(async () => (await visibleModalText())?.includes('新增用户') ?? false, {
          label: '新增弹窗打开',
        });
        await typeIntoPlaceholder('请输入用户名', 'qa_t28');
        await typeIntoPlaceholder('name@example.com', 't28@example.com');
        await clickElement(modalButtonFinder('提交'));
        await waitFor(async () => !(await hasVisibleModal()), {
          label: '新增成功关窗',
        });
        await waitFor(() => announcementIncludes('用户列表已更新'), {
          label: '新增播报 用户列表已更新',
        });
        await waitFor(() => session.evaluate(`document.body.textContent.includes('共 13 条')`), {
          label: '总数变为 13',
        });
      });

      // ── 4. 编辑用户（改邮箱 → 行内回显） ──
      await step('4-edit-user', async () => {
        await typeInto('搜索用户名或邮箱', 'qa_t28');
        await waitFor(() => session.evaluate(`document.body.textContent.includes('共 1 条')`), {
          label: '过滤出 qa_t28（共 1 条）',
        });
        await clickElement(
          `() => [...document.querySelectorAll('.ant-table-tbody button')]
            .find((b) => b.textContent.replace(/\\s+/g, '') === '编辑')`,
        );
        await waitFor(
          async () => (await visibleModalText())?.includes('编辑用户 qa_t28') ?? false,
          { label: '编辑弹窗打开（标题含 qa_t28）' },
        );
        await typeIntoPlaceholder('name@example.com', 't28_edit@example.com');
        await clickElement(modalButtonFinder('提交'));
        await waitFor(async () => !(await hasVisibleModal()), {
          label: '编辑成功关窗',
        });
        // 编辑与新增的播报文案相同（用户列表已更新），以行内邮箱回显为强断言。
        await waitFor(
          () =>
            session.evaluate(
              `(document.querySelector('.ant-table-tbody')?.textContent ?? '')
                .includes('t28_edit@example.com')`,
            ),
          { label: '行内回显新邮箱 t28_edit@example.com' },
        );
      });

      // ── 5. 删除用户（确认框 → 行移除 + 播报） ──
      await step('5-delete-user', async () => {
        await clickElement(
          `() => [...document.querySelectorAll('.ant-table-tbody button')]
            .find((b) => b.textContent.replace(/\\s+/g, '') === '删除')`,
        );
        await waitFor(
          async () => ((await visibleModalText()) ?? '').includes('删除用户 qa_t28？') ?? false,
          { label: '删除确认框（对象 qa_t28）' },
        );
        await clickElement(modalButtonFinder('删除'));
        await waitFor(() => announcementIncludes('用户已删除'), {
          label: '删除播报 用户已删除',
        });
        await waitFor(() => session.evaluate(`document.body.textContent.includes('共 0 条')`), {
          label: '筛选态总数归零（共 0 条）',
        });
        const tbody = await session.evaluate(
          `document.querySelector('.ant-table-tbody')?.textContent ?? ''`,
        );
        assert.ok(!tbody.includes('qa_t28'), 'qa_t28 行应已移除');
      });

      // ── 6. 修改系统偏好（Switch 即时生效 + 播报 + 预览联动） ──
      await step('6-settings-prefs', async () => {
        await clickElement(navLinkFinder('/settings'));
        await waitFor(
          () => session.evaluate(`document.querySelector('h1')?.textContent === '系统设置'`),
          { label: '设置页 h1 就绪' },
        );
        await clickElement(`() => document.querySelector('[aria-label="默认折叠侧栏"]')`);
        await waitFor(() => announcementIncludes('已应用'), {
          label: '偏好变更播报 已应用',
        });
        assert.equal(
          await session.evaluate(`(() => {
            const el = document.querySelector('[aria-label="默认折叠侧栏"]');
            return el?.classList.contains('ant-switch-checked') ?? false;
          })()`),
          true,
          'Switch 应为选中态',
        );
        assert.ok(
          await session.evaluate(`document.body.textContent.includes('侧栏折叠')`),
          '效果预览应联动为「侧栏折叠」',
        );
      });

      // ── 7. 触发 Playground 实验（failRate=0 → 运行 → 已完成） ──
      await step('7-playground-run', async () => {
        await clickElement(navLinkFinder('/playground'));
        await waitPlaygroundReady();
        await setParam('param-concurrency-failRate', 0);
        await clickElement(buttonFinder('运行'));
        await waitFor(
          async () =>
            (await session.evaluate(
              `document.querySelector('[aria-label="实验结果"] .ant-tag')?.textContent.replace(/\\s+/g, '') ?? ''`,
            )) === '已完成',
          { timeoutMs: 30_000, label: '徽标：已完成' },
        );
        assert.ok(
          await session.evaluate(`document.body.textContent.includes('总耗时')`),
          '完成后指标区缺失（总耗时）',
        );
        assert.ok(
          await session.evaluate(`document.body.textContent.includes('本地模拟，无网络请求')`),
          '日志缺少模拟标记',
        );
      });
    },
  );

  test(
    'AC-3: 失败诊断物 — CDP 截图能力实测（test-results/ 落盘且非空）',
    { timeout: 120_000 },
    async () => {
      await openShellPage(session, BASE_URL, '/', VIEWPORTS.desktop1440);
      await waitDashboardReady();
      const file = await captureScreenshot(session, join(SHOT_DIR, 'capability-dashboard.png'));
      assert.ok(existsSync(file), `截图未落盘：${file}`);
      assert.ok(statSync(file).size > 0, `截图文件为空：${file}`);
    },
  );
});
