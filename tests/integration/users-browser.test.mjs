/**
 * BETE-23 / UI-05 用户管理 浏览器行为实测（QA 维护，仅测试代码）。
 * 运行：npm test（node --test；headless Chrome + CDP，零新增依赖）。
 *
 * 与 users.test.mjs（SSR 结构断言）互补，覆盖 issue 打回的 blocker：
 *  - AC-2 防抖搜索：输入即回显、300ms 内计数不变、防抖后过滤（行为实测）；
 *  - AC-2 筛选回第 1 页、分页点击（行为实测）；
 *  - AC-2 新增表单提交成败双路径（成功关窗 + 播报；失败 role=alert 且保留输入）；
 *  - AC-2 删除确认点击流（确认框 → 删除 → 行移除与播报）；
 *  - 窄屏 390：骨架降 3 列、筛选满宽、弹窗窄屏宽度（行为实测）。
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
const BASE_URL = 'http://127.0.0.1:5278';

/** 等用户页就绪：唯一 h1 + 表格首行（首屏骨架 400ms 后转就绪）。 */
async function waitUsersReady(session) {
  await waitFor(
    () => session.evaluate(`document.querySelector('h1')?.textContent === '用户管理'`),
    { label: '用户页 h1 就绪' },
  );
  await waitFor(
    () => session.evaluate(`document.querySelector('.ant-table-tbody tr td') !== null`),
    { label: '用户表格就绪（骨架转就绪）' },
  );
}

/**
 * 真实鼠标点击元素中心（CDP Input 事件，非 JS .click()）。
 * 轮询直到目标可点且坐标稳定：元素可能处于入场缩放动画（坐标逐帧漂移），
 * 或被退场中的遮罩短暂盖住（elementFromPoint 落不到目标上）。
 * 命中一次就派发有风险 —— 弹窗从触发按钮位置缩放入场，动画中点到的坐标
 * 到派发时已落在 wrap 背景上，mask.closable 会直接把弹窗关掉（表单保存
 * 因此从未执行）。要求连续两次采样（间隔 100ms）中心点一致且命中目标
 * 自身或其子孙才派发。
 */
async function clickElement(session, finderJs) {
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
function hasVisibleModal(session) {
  return session.evaluate(
    `[...document.querySelectorAll('.ant-modal')].some((el) => el.getClientRects().length > 0)`,
  );
}

/** 可见弹窗的文本（无可见弹窗返回 null）。 */
function visibleModalText(session) {
  return session.evaluate(`(() => {
    const m = [...document.querySelectorAll('.ant-modal')]
      .find((el) => el.getClientRects().length > 0);
    return m ? m.textContent : null;
  })()`);
}

/** 表格数据行数（剔除 antd 测量行 ant-table-measure-row）。 */
function dataRowCount(session) {
  return session.evaluate(
    `[...document.querySelectorAll('.ant-table-tbody tr')]
      .filter((tr) => !tr.classList.contains('ant-table-measure-row')).length`,
  );
}

/** 原生 value setter 触发 React 受控输入（input 事件冒泡）；返回输入后的即时快照。 */
async function typeInto(session, ariaLabel, text) {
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

function inputValue(session, ariaLabel) {
  return session.evaluate(
    `document.querySelector('input[aria-label=${JSON.stringify(ariaLabel)}]')?.value ?? null`,
  );
}

/** 按 placeholder 定位输入并写入（表单弹窗字段无 aria-label）。 */
async function typeIntoPlaceholder(session, placeholder, text) {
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

/**
 * 打开 aria-label 定位的 antd Select 并点击选项。
 * antd 6：aria-label 落在 Select 内部 Input 上 → .closest('.ant-select') 取根；
 * 已无 .ant-select-selector（结构为 .ant-select > .ant-select-content > input），
 * 在 selector（若存在）或 input 本身派发 mousedown/mouseup/click，冒泡到
 * 根节点的 React onMouseDown（rc-select onInternalMouseDown → toggleOpen）开下拉；
 * 选项用 JS .click()（React onClick，无需 CDP 命中测试）。
 */
async function selectOption(session, ariaLabel, optionText) {
  const opened = await session.evaluate(`(() => {
    const input = document.querySelector('input[aria-label=${JSON.stringify(ariaLabel)}]');
    const root = input?.closest('.ant-select');
    if (!input || !root) return false;
    const target = root.querySelector('.ant-select-selector') ?? input;
    const init = { bubbles: true, cancelable: true, view: window };
    target.dispatchEvent(new MouseEvent('mousedown', init));
    target.dispatchEvent(new MouseEvent('mouseup', init));
    target.dispatchEvent(new MouseEvent('click', init));
    return true;
  })()`);
  assert.ok(opened, `找不到 Select aria-label=${ariaLabel}`);
  await waitFor(
    () =>
      session.evaluate(`(() => {
        const option = [...document.querySelectorAll('.ant-select-item-option')]
          .find((el) =>
            el.textContent.replace(/\\s+/g, '') === ${JSON.stringify(optionText)}
            && el.getClientRects().length > 0,
          );
        if (!option) return false;
        option.click();
        return true;
      })()`),
    { label: `下拉选项「${optionText}」可见并点击` },
  );
}

describe('UI-05 用户管理 浏览器行为实测（headless Chrome + CDP）', () => {
  let browser = null;
  let session = null;
  let devServer = null;

  before(async () => {
    // 端口 5278：5273/5274（shell-acceptance）、5275（ui-regression）、5276（playground-browser）、5277（products-browser）已被占用。
    assert.ok(
      existsSync(join(root, 'node_modules', '.bin', 'vite')),
      'vite 可执行文件缺失（先 npm ci）',
    );
    devServer = spawn(
      join(root, 'node_modules', '.bin', 'vite'),
      ['--port', '5278', '--strictPort', '--bypass-lock'],
      { cwd: root, stdio: 'ignore' },
    );
    await waitFor(
      async () => {
        const res = await globalThis.fetch(`${BASE_URL}/`).catch(() => null);
        return Boolean(res && res.ok);
      },
      { timeoutMs: 60_000, label: 'vite dev (5278) 就绪' },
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
        label: 'vite dev (5278) 退出',
      }).catch(() => devServer.kill('SIGKILL'));
    }
  });

  test(
    'AC-2: 防抖搜索 — 输入即回显、300ms 内计数不变、防抖后过滤（行为实测，1440）',
    { timeout: 120_000 },
    async () => {
      await openShellPage(session, BASE_URL, '/users', VIEWPORTS.desktop1440);
      await waitUsersReady(session);
      assert.match(
        await session.evaluate(`document.body.textContent`),
        /共 12 条/,
        '初始应为全量 12 条',
      );

      // 原子输入：派发 input 与读取快照在同一 evaluate 内完成，无时序竞态。
      const snap = await typeInto(session, '搜索用户名或邮箱', '郑十');
      assert.equal(snap.value, '郑十', '输入框应即时回显（keywordInput）');
      assert.ok(
        snap.totalText.includes('共 12 条'),
        `防抖窗口内计数应保持 12，实测「${snap.totalText}」`,
      );
      assert.ok(!snap.totalText.includes('共 1 条'), '防抖窗口内不应已过滤为 1 条');

      await waitFor(() => session.evaluate(`document.body.textContent.includes('共 1 条')`), {
        label: '防抖后过滤生效（共 1 条）',
      });
      assert.equal(
        await inputValue(session, '搜索用户名或邮箱'),
        '郑十',
        '防抖过滤后输入框应保留关键词',
      );
      const tbody = await session.evaluate(
        `document.querySelector('.ant-table-tbody')?.textContent ?? ''`,
      );
      assert.ok(tbody.includes('郑十'), '结果应含郑十');
      assert.ok(!tbody.includes('张三'), '结果不应含张三');
    },
  );

  test('AC-2: 角色筛选后自动回第 1 页（行为实测，1440）', { timeout: 120_000 }, async () => {
    await openShellPage(session, BASE_URL, '/users', VIEWPORTS.desktop1440);
    await waitUsersReady(session);

    // 先到第 2 页，再触发筛选 → 应回第 1 页。
    // BETE-29 AC-3：换 Key 过渡期 keepPreviousData 顶位旧数据，等待必须
    // 同时观察分页态与新数据落地，否则会在占位窗口内误判。
    await clickElement(
      session,
      `() => [...document.querySelectorAll('.ant-pagination-item')]
        .find((el) => el.textContent.replace(/\\s+/g, '') === '2')`,
    );
    await waitFor(
      () =>
        session.evaluate(
          `document.querySelector('.ant-pagination-item-active')
            ?.textContent.replace(/\\s+/g, '') === '2'
            && (document.querySelector('.ant-table-tbody')?.textContent ?? '').includes('黄澈')`,
        ),
      { label: '分页切到第 2 页且数据到位' },
    );

    await selectOption(session, '按角色筛选', '管理员');
    await waitFor(
      () =>
        session.evaluate(
          `document.querySelector('.ant-pagination-item-active')
            ?.textContent.replace(/\\s+/g, '') === '1'
            && document.body.textContent.includes('共 3 条')`,
        ),
      { label: '筛选后回到第 1 页且数据到位（共 3 条）' },
    );
    assert.match(await session.evaluate(`document.body.textContent`), /共 3 条/, '管理员应为 3 条');
    assert.equal(await dataRowCount(session), 3, '管理员 3 行应全部渲染');
  });

  test(
    'AC-2: 分页点击 — 第 2 页 2 行且计数保持全量（行为实测，1440）',
    { timeout: 120_000 },
    async () => {
      await openShellPage(session, BASE_URL, '/users', VIEWPORTS.desktop1440);
      await waitUsersReady(session);

      await clickElement(
        session,
        `() => [...document.querySelectorAll('.ant-pagination-item')]
        .find((el) => el.textContent.replace(/\\s+/g, '') === '2')`,
      );
      // BETE-29 AC-3：过渡期保留上一页数据（不闪骨架），故等待需覆盖新页数据落地。
      await waitFor(
        () =>
          session.evaluate(
            `document.querySelector('.ant-pagination-item-active')
            ?.textContent.replace(/\\s+/g, '') === '2'
            && (document.querySelector('.ant-table-tbody')?.textContent ?? '').includes('黄澈')`,
          ),
        { label: '分页切到第 2 页且数据到位' },
      );
      assert.match(
        await session.evaluate(`document.body.textContent`),
        /共 12 条/,
        '分页不改变总数计数',
      );
      assert.equal(await dataRowCount(session), 2, '第 2 页应为 2 行（12 − 10）');
      const tbody = await session.evaluate(
        `document.querySelector('.ant-table-tbody')?.textContent ?? ''`,
      );
      assert.ok(tbody.includes('黄澈') && tbody.includes('徐澜'), '第 2 页应为黄澈、徐澜');
      assert.ok(!tbody.includes('张三'), '第 2 页不应含第 1 页的张三');
    },
  );

  test(
    'BETE-29 AC-1: 跨页重名预检 — 第 2 页弹窗内输入第 1 页用户名即字段级报错（行为实测，1440）',
    { timeout: 120_000 },
    async () => {
      await openShellPage(session, BASE_URL, '/users', VIEWPORTS.desktop1440);
      await waitUsersReady(session);

      // 先到第 2 页：张三（第 1 页）不在本页 —— 旧实现的当前页预检在此必然漏判。
      // BETE-29 AC-3：过渡期 keepPreviousData 顶位第 1 页数据，等待需覆盖新页数据落地。
      await clickElement(
        session,
        `() => [...document.querySelectorAll('.ant-pagination-item')]
          .find((el) => el.textContent.replace(/\\s+/g, '') === '2')`,
      );
      await waitFor(
        () =>
          session.evaluate(
            `document.querySelector('.ant-pagination-item-active')
              ?.textContent.replace(/\\s+/g, '') === '2'
              && (document.querySelector('.ant-table-tbody')?.textContent ?? '').includes('黄澈')`,
          ),
        { label: '分页切到第 2 页且数据到位' },
      );
      const tbody = await session.evaluate(
        `document.querySelector('.ant-table-tbody')?.textContent ?? ''`,
      );
      assert.ok(!tbody.includes('张三'), '前置条件：第 2 页不应含张三');

      // 打开新增弹窗 → 触发全量用户名预检（enabled: modal.open）
      await clickElement(session, buttonFinder('新增用户'));
      await waitFor(async () => (await visibleModalText(session))?.includes('新增用户') ?? false, {
        label: '新增弹窗打开',
      });

      // 等全量预检 HTTP 完成：openShellPage 清 localStorage 并 reload → 全新
      // document → performance 时间轴从零开始，pageSize=10000 资源条目出现
      // 即全量查询（page=1 + 大 pageSize 一次取全）已完成。
      await waitFor(
        () =>
          session.evaluate(
            `performance.getEntriesByType('resource')
              .some((e) => e.name.includes('pageSize=10000'))`,
          ),
        { label: '全量用户名预检请求落地（pageSize=10000）' },
      );

      // 输入第 1 页用户名 → 字段级预检命中「用户名已存在」（不提交、不点提交按钮）。
      // 交替一个非重名探测值触发 onChange：React 值追踪会吞掉同值重派；
      // 若首次输入早于全量数据进 React 树，下一轮重输「张三」即可再次校验。
      await waitFor(
        async () => {
          await typeIntoPlaceholder(session, '请输入用户名', '张三');
          if (((await visibleModalText(session)) ?? '').includes('用户名已存在')) return true;
          await typeIntoPlaceholder(session, '请输入用户名', 'zz_probe');
          return false;
        },
        { timeoutMs: 15_000, label: '跨页重名字段级报错（未提交）' },
      );
      assert.ok(await hasVisibleModal(session), '仅字段级预检报错，弹窗不应关闭');

      await clickElement(session, modalButtonFinder('取消'));
      await waitFor(async () => !(await hasVisibleModal(session)), {
        label: '取消关闭弹窗',
      });
    },
  );

  test(
    'AC-2: 新增用户表单 — 提交成功/失败双路径（行为实测，1440）',
    { timeout: 120_000 },
    async () => {
      await openShellPage(session, BASE_URL, '/users', VIEWPORTS.desktop1440);
      await waitUsersReady(session);

      // 成功路径：填表 → 提交 → 关窗 + 播报 + 计数 13。
      await clickElement(session, buttonFinder('新增用户'));
      await waitFor(async () => (await visibleModalText(session))?.includes('新增用户') ?? false, {
        label: '新增弹窗打开',
      });
      await typeIntoPlaceholder(session, '请输入用户名', 'qa_browser_01');
      await typeIntoPlaceholder(session, 'name@example.com', 'qa01@example.com');
      await clickElement(session, modalButtonFinder('提交'));
      await waitFor(async () => !(await hasVisibleModal(session)), {
        label: '成功提交后弹窗关闭',
      });
      await waitFor(
        () =>
          session.evaluate(
            `[...document.querySelectorAll('[aria-live="polite"]')]
              .some((el) => el.textContent.includes('用户列表已更新'))`,
          ),
        { label: '成功播报 用户列表已更新' },
      );
      await waitFor(() => session.evaluate(`document.body.textContent.includes('共 13 条')`), {
        label: '总数变为 13',
      });

      // 失败路径：fail 前缀 → role=alert 展示、弹窗不关、输入保留 → 取消关闭。
      await clickElement(session, buttonFinder('新增用户'));
      await waitFor(async () => (await visibleModalText(session))?.includes('新增用户') ?? false, {
        label: '再次打开新增弹窗',
      });
      await typeIntoPlaceholder(session, '请输入用户名', 'fail_qa');
      await typeIntoPlaceholder(session, 'name@example.com', 'fail@example.com');
      await clickElement(session, modalButtonFinder('提交'));
      await waitFor(
        () =>
          session.evaluate(`(() => {
            const m = [...document.querySelectorAll('.ant-modal')]
              .find((el) => el.getClientRects().length > 0);
            const alert = m?.querySelector('[role="alert"]');
            return Boolean(alert && alert.textContent.includes('保存失败'));
          })()`),
        { label: '失败 role=alert 展示且弹窗仍可见' },
      );
      assert.ok(await hasVisibleModal(session), '失败不应关闭弹窗');
      assert.equal(
        await session.evaluate(
          `document.querySelector('input[placeholder="请输入用户名"]')?.value ?? ''`,
        ),
        'fail_qa',
        '失败后应保留已填用户名',
      );

      await clickElement(session, modalButtonFinder('取消'));
      await waitFor(async () => !(await hasVisibleModal(session)), {
        label: '取消关闭弹窗',
      });
    },
  );

  test(
    'AC-2: 删除确认点击流 — 确认框 → 删除 → 行移除与播报（行为实测，1440）',
    { timeout: 120_000 },
    async () => {
      await openShellPage(session, BASE_URL, '/users', VIEWPORTS.desktop1440);
      await waitUsersReady(session);

      // 桌面首行为张三，操作列直接是「删除」按钮（无折叠）。
      await clickElement(
        session,
        `() => [...document.querySelectorAll('.ant-table-tbody button')]
          .find((b) => b.textContent.replace(/\\s+/g, '') === '删除')`,
      );
      await waitFor(
        async () => ((await visibleModalText(session)) ?? '').includes('删除用户 张三？') ?? false,
        { label: '删除确认框（对象 张三）' },
      );

      await clickElement(session, modalButtonFinder('删除'));
      await waitFor(() => session.evaluate(`document.body.textContent.includes('共 11 条')`), {
        label: '删除后总数 11',
      });
      await waitFor(
        () =>
          session.evaluate(
            `[...document.querySelectorAll('[aria-live="polite"]')]
              .some((el) => el.textContent.includes('用户已删除'))`,
          ),
        { label: '删除播报 用户已删除' },
      );
      // 断言限定 tbody：隐藏的确认框标题滞留 document，不参与行内容判定。
      const tbody = await session.evaluate(
        `document.querySelector('.ant-table-tbody')?.textContent ?? ''`,
      );
      assert.ok(!tbody.includes('张三'), '张三行应已移除');
      assert.ok(tbody.includes('李四'), '后续行应顶上首行');
    },
  );

  test(
    'AC-2: 窄屏 390 — 骨架降 3 列、筛选满宽、弹窗窄屏宽度（行为实测）',
    { timeout: 120_000 },
    async () => {
      await openShellPage(session, BASE_URL, '/users', VIEWPORTS.mobile390);
      assert.equal(
        await session.evaluate(`document.querySelector('h1')?.textContent ?? ''`),
        '用户管理',
        '用户页 h1 缺失',
      );

      // 骨架窗口（首屏 400ms）内抓到 → 断言仅 3 列可见；错过则以表格就绪兜底。
      const outcome = await waitFor(
        () =>
          session.evaluate(`(() => {
            if (document.querySelector('.ant-table-tbody tr td')) return { state: 'ready' };
            const sk = document.querySelector('[aria-label="用户列表加载中"]');
            if (!sk) return null;
            const head = sk.querySelector('[aria-hidden="true"]');
            if (!head) return null;
            const visible = [...head.querySelectorAll(':scope > span')]
              .filter((cell) => cell.offsetWidth > 0).length;
            return { state: 'skeleton', visible };
          })()`),
        { intervalMs: 40, timeoutMs: 5_000, label: '窄屏骨架或表格就绪' },
      );
      if (outcome.state === 'skeleton') {
        assert.equal(outcome.visible, 3, `窄屏骨架应仅 3 列可见，实测 ${outcome.visible}`);
        await waitFor(
          () => session.evaluate(`document.querySelector('.ant-table-tbody tr td') !== null`),
          { label: '骨架转表格就绪' },
        );
      }

      // 搜索框满宽：≥ innerWidth − 48（390 → 342；实际 366 = 390 − 2×12 主区 padding）。
      // antd Input 带 clear/前缀时 className 落在 affix-wrapper 上：内层 input 因
      // wrapper 内边距窄 40px（实测 326），量内层会误报，故量父级 wrapper（控件真实占位宽；
      // 若回退 width:240px，wrapper 同样 240 < 342，仍能拦住回归）。
      const search = await session.evaluate(`(() => {
        const input = document.querySelector('input[aria-label="搜索用户名或邮箱"]');
        if (!input) return null;
        const rect = (input.parentElement ?? input).getBoundingClientRect();
        return { width: rect.width, innerWidth: window.innerWidth };
      })()`);
      assert.ok(search, '搜索框缺失');
      assert.ok(
        search.width >= search.innerWidth - 48,
        `窄屏筛选应满宽：实测 ${search.width} < innerWidth−48 = ${search.innerWidth - 48}`,
      );

      // 弹窗宽度 = 100vw − 24px（390 → 366）。
      await clickElement(session, buttonFinder('新增用户'));
      await waitFor(async () => (await visibleModalText(session))?.includes('新增用户') ?? false, {
        label: '窄屏新增弹窗打开',
      });
      const modalWidth = await session.evaluate(`(() => {
        const m = [...document.querySelectorAll('.ant-modal')]
          .find((el) => el.getClientRects().length > 0);
        return m ? m.getBoundingClientRect().width : 0;
      })()`);
      const expected = search.innerWidth - 24;
      assert.ok(
        Math.abs(modalWidth - expected) <= 2,
        `窄屏弹窗宽应 ${expected}，实测 ${modalWidth}`,
      );

      await clickElement(session, modalButtonFinder('取消'));
      await waitFor(async () => !(await hasVisibleModal(session)), {
        label: '窄屏弹窗关闭',
      });
    },
  );
});
