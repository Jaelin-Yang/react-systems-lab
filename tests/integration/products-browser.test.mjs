/**
 * BETE-23 / UI-06 商品管理 浏览器行为实测（QA 维护，仅测试代码）。
 * 运行：npm test（node --test；headless Chrome + CDP，零新增依赖）。
 *
 * 与 products.test.mjs（SSR 结构断言）互补，覆盖用户可见行为与 issue 风险项：
 *  - AC-3 模式切换保留筛选/分页（行为实测，非源码断言）；
 *  - AC-3 搜索无匹配 → 空态 → 清除筛选恢复（异常路径）；
 *  - AC-3 详情抽屉打开/关闭（1440 桌面 + 390 窄屏全宽）；
 *  - AC-3 虚拟列表对比区 768 断点：高度不塌陷、表头不错位、窗口化真实（issue 风险项）；
 *  - AC-3 视口 1440→390 切换：无页面级横向溢出、虚拟列表降 4 列 + min-height 兜底。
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
const BASE_URL = 'http://127.0.0.1:5277';

const VIRTUAL_TABLE = '[role="table"][aria-label="商品列表（虚拟滚动）"]';

/** 等商品页就绪：唯一 h1 + 普通模式表格首行（Query 首拉完成前为骨架）。 */
async function waitProductsReady(session) {
  await waitFor(
    () => session.evaluate(`document.querySelector('h1')?.textContent === '商品管理'`),
    { label: '商品页 h1 就绪' },
  );
  await waitFor(
    () => session.evaluate(`document.querySelector('.ant-table-tbody tr td') !== null`),
    { label: '商品表格就绪（骨架转就绪）' },
  );
}

/**
 * 真实鼠标点击元素中心（CDP Input 事件，非 JS .click()）。
 * 轮询直到目标可点：元素可能处于入场动画（坐标暂时在视口外），
 * 或被退场中的遮罩短暂盖住（elementFromPoint 落不到目标上），
 * 两者都会点空 —— 中心点必须命中目标自身或其子孙/祖先才派发事件。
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

/** Segmented 选项（按可见文本定位，如 '虚拟列表'；antd 6 标签为 div.ant-segmented-item-label）。 */
function segmentedOptionFinder(label) {
  return `() => [...document.querySelectorAll('[aria-label="展示模式"] .ant-segmented-item-label')]
    .find((el) => el.textContent.trim() === ${JSON.stringify(label)} && el.children.length === 0)`;
}

/** 原生 value setter 触发 React 受控输入（input 事件冒泡）。 */
async function typeInto(session, ariaLabel, text) {
  const ok = await session.evaluate(`(() => {
    const input = document.querySelector('input[aria-label=${JSON.stringify(ariaLabel)}]');
    if (!input) return false;
    input.focus();
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
    setter.call(input, ${JSON.stringify(text)});
    input.dispatchEvent(new Event('input', { bubbles: true }));
    return true;
  })()`);
  assert.ok(ok, `找不到输入框 aria-label=${ariaLabel}`);
}

function inputValue(session, ariaLabel) {
  return session.evaluate(
    `document.querySelector('input[aria-label=${JSON.stringify(ariaLabel)}]')?.value ?? null`,
  );
}

/** 等抽屉入场动画落位（.ant-drawer-open 先于过渡出现，宽度不变但位置仍在滑入）。 */
function waitDrawerSettled(session, label) {
  return waitFor(
    () =>
      session.evaluate(`(() => {
        const w = document.querySelector('.ant-drawer-content-wrapper');
        if (!w) return false;
        const r = w.getBoundingClientRect();
        return r.width > 0 && r.left >= -0.5 && r.right <= window.innerWidth + 0.5;
      })()`),
    { label },
  );
}

describe('UI-06 商品管理 浏览器行为实测（headless Chrome + CDP）', () => {
  let browser = null;
  let session = null;
  let devServer = null;

  before(async () => {
    // 端口 5277：5273/5274（shell-acceptance）、5275（ui-regression）、5276（playground-browser）已被占用。
    assert.ok(
      existsSync(join(root, 'node_modules', '.bin', 'vite')),
      'vite 可执行文件缺失（先 npm ci）',
    );
    devServer = spawn(
      join(root, 'node_modules', '.bin', 'vite'),
      ['--port', '5277', '--strictPort', '--bypass-lock'],
      { cwd: root, stdio: 'ignore' },
    );
    await waitFor(
      async () => {
        const res = await globalThis.fetch(`${BASE_URL}/`).catch(() => null);
        return Boolean(res && res.ok);
      },
      { timeoutMs: 60_000, label: 'vite dev (5277) 就绪' },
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
        label: 'vite dev (5277) 退出',
      }).catch(() => devServer.kill('SIGKILL'));
    }
  });

  test('AC-3: 模式切换保留筛选条件与结果（行为实测，1440）', { timeout: 120_000 }, async () => {
    await openShellPage(session, BASE_URL, '/products', VIEWPORTS.desktop1440);
    await waitProductsReady(session);
    assert.match(
      await session.evaluate(`document.body.textContent`),
      /共 5284 条/,
      '初始应为全量 5284 条',
    );

    // 唯一命中边界：SKU-00001 全数据集仅 1 条。
    await typeInto(session, '搜索商品名或编号', 'SKU-00001');
    await waitFor(() => session.evaluate(`document.body.textContent.includes('共 1 条')`), {
      label: '防抖后筛选生效（共 1 条）',
    });
    assert.equal(await inputValue(session, '搜索商品名或编号'), 'SKU-00001');

    // 切虚拟模式：筛选、输入框、播报同时保持/生效。
    await clickElement(session, segmentedOptionFinder('虚拟列表'));
    await waitFor(
      () => session.evaluate(`document.querySelector(${JSON.stringify(VIRTUAL_TABLE)}) !== null`),
      { label: '虚拟列表挂载' },
    );
    assert.equal(
      await session.evaluate(
        `document.querySelector(${JSON.stringify(VIRTUAL_TABLE)})?.getAttribute('aria-rowcount')`,
      ),
      '2',
      '虚拟模式 aria-rowcount 应为 筛选数 1 + 表头 1',
    );
    assert.equal(
      await inputValue(session, '搜索商品名或编号'),
      'SKU-00001',
      '切换模式不应清空搜索框',
    );
    assert.match(await session.evaluate(`document.body.textContent`), /共 1 条/, '筛选不应被重置');
    assert.match(await session.evaluate(`document.body.textContent`), /当前：虚拟（滚动流畅）/);
    assert.ok(
      await session.evaluate(
        `[...document.querySelectorAll('[aria-live="polite"]')]
            .some((el) => el.textContent.includes('已切换到虚拟列表模式'))`,
      ),
      '模式切换应 aria-live 播报',
    );

    // 切回普通模式：筛选与输入仍保持。
    await clickElement(session, segmentedOptionFinder('普通列表'));
    await waitFor(
      () => session.evaluate(`document.querySelector('.ant-table-tbody tr td') !== null`),
      { label: '普通表格恢复' },
    );
    assert.equal(await inputValue(session, '搜索商品名或编号'), 'SKU-00001', '切回后搜索框仍保持');
    assert.match(await session.evaluate(`document.body.textContent`), /共 1 条/);
    // 过滤 q=SKU-00001 命中的是生成行（genIndex 0 → digital 池 → 蓝牙音箱 A01），非锚点。
    assert.match(await session.evaluate(`document.body.textContent`), /蓝牙音箱 A01/);

    // 重置边界：一键清空筛选恢复全量。
    await clickElement(
      session,
      `() => [...document.querySelectorAll('button')]
        .find((b) => b.textContent.replace(/\\s+/g, '') === '重置')`,
    );
    await waitFor(() => session.evaluate(`document.body.textContent.includes('共 5284 条')`), {
      label: '重置后恢复全量',
    });
    assert.equal(await inputValue(session, '搜索商品名或编号'), '', '重置应清空搜索框');
  });

  test(
    'AC-3: 搜索无匹配 → 空态 → 清除筛选恢复（异常路径，1440）',
    { timeout: 120_000 },
    async () => {
      await openShellPage(session, BASE_URL, '/products', VIEWPORTS.desktop1440);
      await waitProductsReady(session);

      await typeInto(session, '搜索商品名或编号', 'zzz-不存在的商品-9f2a');
      await waitFor(() => session.evaluate(`document.body.textContent.includes('无匹配商品')`), {
        label: '筛选空态出现',
      });
      assert.ok(
        await session.evaluate(`document.body.textContent.includes('共 0 条')`),
        '空态计数应为 0',
      );
      assert.ok(
        !(await session.evaluate(`document.body.textContent.includes('暂无商品')`)),
        '带筛选时不应显示「暂无商品」（区分无匹配 vs 无数据）',
      );

      await clickElement(
        session,
        `() => [...document.querySelectorAll('button')]
        .find((b) => b.textContent.replace(/\\s+/g, '') === '清除筛选')`,
      );
      await waitFor(() => session.evaluate(`document.body.textContent.includes('共 5284 条')`), {
        label: '清除筛选后恢复全量',
      });
      assert.equal(await inputValue(session, '搜索商品名或编号'), '', '清除筛选应清空搜索框');
      assert.ok(
        await session.evaluate(`document.querySelector('.ant-table-tbody tr td') !== null`),
        '恢复后应有数据行',
      );
    },
  );

  test('AC-3: 详情抽屉打开/关闭（1440 桌面 + 390 窄屏全宽）', { timeout: 120_000 }, async () => {
    await openShellPage(session, BASE_URL, '/products', VIEWPORTS.desktop1440);
    await waitProductsReady(session);

    await clickElement(
      session,
      `() => [...document.querySelectorAll('.ant-table-tbody button')]
          .find((b) => b.textContent.replace(/\\s+/g, '') === '详情')`,
    );
    await waitFor(() => session.evaluate(`document.querySelector('.ant-drawer-open') !== null`), {
      label: '桌面抽屉打开',
    });
    await waitDrawerSettled(session, '桌面抽屉动画落位');
    const drawerText = await session.evaluate(
      `document.querySelector('.ant-drawer')?.textContent ?? ''`,
    );
    // 首行 = 锚点 p_001（插入序，无排序）：无线耳机 A01 / SKU-1001 / 199 元。
    for (const expected of ['无线耳机 A01', 'SKU-1001', '¥199.00', '商品名称', '描述']) {
      assert.ok(drawerText.includes(expected), `抽屉缺少字段/值：${expected}`);
    }
    assert.ok(!drawerText.includes('编辑'), '只读抽屉不应有编辑入口（页面无商品 CRUD）');
    const desktopWidth = await session.evaluate(
      `document.querySelector('.ant-drawer-content-wrapper')?.getBoundingClientRect().width ?? 0`,
    );
    assert.ok(Math.abs(desktopWidth - 480) <= 1, `桌面抽屉宽应 480，实测 ${desktopWidth}`);

    await clickElement(
      session,
      `() => [...document.querySelectorAll('.ant-drawer button')]
          .find((b) => b.textContent.replace(/\\s+/g, '') === '关闭')`,
    );
    await waitFor(() => session.evaluate(`document.querySelector('.ant-drawer-open') === null`), {
      label: '桌面抽屉关闭',
    });

    // 窄屏：同一抽屉全宽可用（spec §5.2：<768px 全屏宽）。
    await session.send('Emulation.setDeviceMetricsOverride', {
      width: VIEWPORTS.mobile390.width,
      height: VIEWPORTS.mobile390.height,
      deviceScaleFactor: 1,
      mobile: false,
    });
    await waitFor(() => session.evaluate(`window.innerWidth === 390`), {
      label: '视口切到 390',
    });
    await waitFor(
      () => session.evaluate(`document.querySelector('.ant-table-tbody tr td') !== null`),
      { label: '390 下表格就绪' },
    );
    await clickElement(
      session,
      `() => [...document.querySelectorAll('.ant-table-tbody button')]
          .find((b) => b.textContent.replace(/\\s+/g, '') === '详情')`,
    );
    await waitFor(() => session.evaluate(`document.querySelector('.ant-drawer-open') !== null`), {
      label: '窄屏抽屉打开',
    });
    await waitDrawerSettled(session, '窄屏抽屉动画落位');
    const mobile = await session.evaluate(`(() => {
        const wrapper = document.querySelector('.ant-drawer-content-wrapper');
        const close = [...document.querySelectorAll('.ant-drawer button')]
          .find((b) => b.textContent.replace(/\\s+/g, '') === '关闭');
        if (!wrapper || !close) return null;
        const wr = wrapper.getBoundingClientRect();
        const cr = close.getBoundingClientRect();
        return { width: wr.width, closeRight: cr.right, closeVisible: cr.width > 0 && cr.height > 0 };
      })()`);
    assert.ok(mobile, '窄屏抽屉/关闭按钮缺失');
    assert.ok(Math.abs(mobile.width - 390) <= 1, `窄屏抽屉应全宽 390，实测 ${mobile.width}`);
    assert.ok(mobile.closeVisible, '窄屏关闭按钮应可见');
    assert.ok(mobile.closeRight <= 390.5, `关闭按钮不应溢出视口（right=${mobile.closeRight}）`);

    await clickElement(
      session,
      `() => [...document.querySelectorAll('.ant-drawer button')]
          .find((b) => b.textContent.replace(/\\s+/g, '') === '关闭')`,
    );
    await waitFor(() => session.evaluate(`document.querySelector('.ant-drawer-open') === null`), {
      label: '窄屏抽屉关闭',
    });
  });

  test(
    'AC-3: 虚拟列表对比区 768 断点 — 高度不塌陷/表头不错位/窗口化（issue 风险项实测）',
    { timeout: 120_000 },
    async () => {
      await openShellPage(session, BASE_URL, '/products', VIEWPORTS.tablet768);
      await waitProductsReady(session);
      await clickElement(session, segmentedOptionFinder('虚拟列表'));
      await waitFor(
        () => session.evaluate(`document.querySelector(${JSON.stringify(VIRTUAL_TABLE)}) !== null`),
        { label: '768 虚拟列表挂载' },
      );
      await waitFor(
        () =>
          session.evaluate(
            `document.querySelector(${JSON.stringify(VIRTUAL_TABLE)})
              .style.getPropertyValue('--virtual-h').endsWith('px')`,
          ),
        { label: '--virtual-h 客户端写入' },
      );

      // 1) 高度策略：实测值 = max(320, 视口高 − scroller 文档位 − 24)，且不塌陷。
      const heightInfo = await session.evaluate(`(() => {
        const el = document.querySelector(${JSON.stringify(VIRTUAL_TABLE)});
        const topDoc = el.getBoundingClientRect().top + window.scrollY;
        const expected = Math.max(320, Math.round(window.innerHeight - topDoc - 24));
        return { clientHeight: el.clientHeight, expected, innerHeight: window.innerHeight, topDoc };
      })()`);
      assert.ok(
        heightInfo.clientHeight >= 320,
        `对比区高度不得塌陷（<320），实测 ${heightInfo.clientHeight}`,
      );
      assert.ok(
        Math.abs(heightInfo.clientHeight - heightInfo.expected) <= 2,
        `高度应符合公式：实测 ${heightInfo.clientHeight} vs 公式 ${heightInfo.expected}` +
          `（innerHeight=${heightInfo.innerHeight}, topDoc=${heightInfo.topDoc}）`,
      );

      // 2) 表头/行同轨：首屏左缘差为 0（表头与行共用 gridStyle）。
      const align0 = await session.evaluate(`(() => {
        const el = document.querySelector(${JSON.stringify(VIRTUAL_TABLE)});
        const header = el.querySelector('[role="row"][aria-rowindex="1"]');
        const row = el.querySelector('[role="row"][aria-rowindex="2"]');
        const hCell = header.querySelector('[role="columnheader"]').getBoundingClientRect();
        const rCell = row.querySelector('[role="cell"]').getBoundingClientRect();
        return { diff: hCell.left - rCell.left, scrollLeft: el.scrollLeft,
                 scrollWidth: el.scrollWidth, clientWidth: el.clientWidth };
      })()`);
      assert.ok(Math.abs(align0.diff) <= 0.5, `表头/行左缘差应为 0，实测 ${align0.diff}px`);
      assert.ok(
        align0.scrollWidth > align0.clientWidth,
        '768 下对比区应存在横向溢出（minWidth 824 > 内容宽），否则横向同轨断言无意义',
      );

      // 3) 横向滚动 120px 后表头与行仍同轨（防表头错位）。
      await session.evaluate(`(() => {
        const el = document.querySelector(${JSON.stringify(VIRTUAL_TABLE)});
        el.scrollLeft = 120;
        return true;
      })()`);
      await waitFor(
        () =>
          session.evaluate(
            `document.querySelector(${JSON.stringify(VIRTUAL_TABLE)}).scrollLeft === 120`,
          ),
        { label: 'scrollLeft=120 生效' },
      );
      const align120 = await session.evaluate(`(() => {
        const el = document.querySelector(${JSON.stringify(VIRTUAL_TABLE)});
        const header = el.querySelector('[role="row"][aria-rowindex="1"]');
        const row = el.querySelector('[role="row"][aria-rowindex="2"]');
        const hCell = header.querySelector('[role="columnheader"]').getBoundingClientRect();
        const rCell = row.querySelector('[role="cell"]').getBoundingClientRect();
        return hCell.left - rCell.left;
      })()`);
      assert.ok(
        Math.abs(align120) <= 0.5,
        `横向滚动 120px 后表头/行左缘差应为 0，实测 ${align120}px`,
      );

      // 4) 深滚窗口化：任一时刻只渲染少量行，表头仍吸顶、仍同轨。
      await session.evaluate(`(() => {
        const el = document.querySelector(${JSON.stringify(VIRTUAL_TABLE)});
        el.scrollTop = 60000;
        return true;
      })()`);
      await waitFor(
        () =>
          session.evaluate(`(() => {
            const el = document.querySelector(${JSON.stringify(VIRTUAL_TABLE)});
            const rows = el.querySelectorAll('[role="row"][aria-rowindex]');
            if (rows.length < 2) return false;
            return Number(rows[1].getAttribute('aria-rowindex')) > 1000;
          })()`),
        { label: '深滚窗口移动（首行 aria-rowindex > 1000）' },
      );
      const deep = await session.evaluate(`(() => {
        const el = document.querySelector(${JSON.stringify(VIRTUAL_TABLE)});
        const rows = el.querySelectorAll('[role="row"][aria-rowindex]');
        const header = el.querySelector('[role="row"][aria-rowindex="1"]');
        const first = el.querySelector('[role="row"][aria-rowindex]:not([aria-rowindex="1"])');
        const hCell = header.querySelector('[role="columnheader"]').getBoundingClientRect();
        const rCell = first.querySelector('[role="cell"]').getBoundingClientRect();
        return {
          rowCount: rows.length,
          firstIndex: Number(first.getAttribute('aria-rowindex')),
          stickyTop: header.getBoundingClientRect().top - el.getBoundingClientRect().top,
          diff: hCell.left - rCell.left,
          scrollTop: el.scrollTop,
        };
      })()`);
      assert.ok(deep.scrollTop >= 60000, `应深滚到 60000，实测 ${deep.scrollTop}`);
      assert.ok(deep.firstIndex > 1000, `窗口应已移动，首行 aria-rowindex=${deep.firstIndex}`);
      assert.ok(
        deep.rowCount >= 15 && deep.rowCount <= 60,
        `窗口化应只渲染视口±缓冲行（15–60），实测 ${deep.rowCount}`,
      );
      assert.ok(
        Math.abs(deep.stickyTop) <= 1,
        `深滚后表头应吸顶（偏差 ≤1px），实测 ${deep.stickyTop}px`,
      );
      assert.ok(Math.abs(deep.diff) <= 0.5, `深滚后表头/行仍应同轨，实测 ${deep.diff}px`);
    },
  );

  test(
    'AC-3: 视口 1440→390 切换 — 无页面级横向溢出，虚拟列表降 4 列 + min-height 兜底',
    { timeout: 120_000 },
    async () => {
      await openShellPage(session, BASE_URL, '/products', VIEWPORTS.desktop1440);
      await waitProductsReady(session);

      await session.send('Emulation.setDeviceMetricsOverride', {
        width: VIEWPORTS.mobile390.width,
        height: VIEWPORTS.mobile390.height,
        deviceScaleFactor: 1,
        mobile: false,
      });
      await waitFor(() => session.evaluate(`window.innerWidth === 390`), {
        label: '视口切到 390',
      });
      await waitFor(
        () => session.evaluate(`document.querySelector('.ant-table-tbody tr td') !== null`),
        { label: '390 下表格就绪' },
      );

      const overflow = await session.evaluate(`({
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
      })`);
      assert.ok(
        overflow.scrollWidth <= overflow.innerWidth,
        `390 下页面不应横向溢出：scrollWidth=${overflow.scrollWidth} > innerWidth=${overflow.innerWidth}`,
      );

      await clickElement(session, segmentedOptionFinder('虚拟列表'));
      await waitFor(
        () => session.evaluate(`document.querySelector(${JSON.stringify(VIRTUAL_TABLE)}) !== null`),
        { label: '390 虚拟列表挂载' },
      );
      await waitFor(
        () =>
          session.evaluate(
            `document.querySelector(${JSON.stringify(VIRTUAL_TABLE)})
              .style.getPropertyValue('--virtual-h').endsWith('px')`,
          ),
        { label: '390 下 --virtual-h 写入' },
      );
      const mobileVirtual = await session.evaluate(`(() => {
        const el = document.querySelector(${JSON.stringify(VIRTUAL_TABLE)});
        const headers = el.querySelectorAll('[role="columnheader"]');
        const overflowX = el.scrollWidth > el.clientWidth;
        return { height: el.clientHeight, columns: headers.length, overflowX };
      })()`);
      assert.ok(
        mobileVirtual.height >= 320,
        `390 下对比区高度不得塌陷（min-height 兜底），实测 ${mobileVirtual.height}`,
      );
      assert.equal(mobileVirtual.columns, 4, '390 下虚拟列表应降为 4 列');
      assert.ok(
        mobileVirtual.overflowX,
        '390 下 minWidth 472 > 内容宽，对比区应自身横向滚动（页面不溢出）',
      );

      const pageOverflow = await session.evaluate(`({
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
      })`);
      assert.ok(
        pageOverflow.scrollWidth <= pageOverflow.innerWidth,
        `390 虚拟模式下页面仍不应横向溢出：${pageOverflow.scrollWidth} > ${pageOverflow.innerWidth}`,
      );
    },
  );
});
