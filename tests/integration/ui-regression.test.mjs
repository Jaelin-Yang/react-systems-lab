/**
 * BETE-23 / UI-08 五页 × 多视口视觉回归（AC-5，headless Chrome + CDP，零新增依赖）。
 *
 * 覆盖视口取 AC-5（1440/1024/768/390）与 tech-lead 指派（1920/1440/1376/768）
 * 的并集共 6 个：1920 / 1440 / 1376 / 1024 / 768 / 390。
 *  - 几何回归：5 路由 × 6 视口 —— 无横向溢出、唯一可见 h1、Header 64 sticky、
 *    侧栏宽度与汉堡可见性符合 spec §4 断点、无可访问名称缺失的可见交互元素；
 *  - 对比度抽样（1440）：h1 / 正文 / 选中导航 / 首个主按钮 WCAG ratio ≥ 4.5；
 *  - 键盘焦点：Tab → skip-link 可见且 2px 实线焦点环，继续 Tab 焦点进入页面；
 *  - 设置页交互：单选 / Switch / Select 即时生效（含侧栏联动到 Shell aside）+
 *    localStorage 持久化 + message 反馈 + 恢复默认二次确认；390 触控区域 ≥36px；
 *  - reduced-motion：emulate 后 transition-duration 收敛到 0.01ms。
 *
 * 浏览器依赖：本机 Chrome（QA_CHROME_PATH 可覆盖）；缺失时直接失败，不静默跳过。
 */
import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { QaBrowser, openShellPage, waitFor } from '../helpers/cdp-client.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const BASE_URL = 'http://127.0.0.1:5275';

/** 6 视口并集（AC-5 ∪ tech-lead 指派）+ spec §4 断点期望。 */
const REGRESSION_VIEWPORTS = {
  wide1920: { width: 1920, height: 1080, aside: 220, hamburger: false },
  desktop1440: { width: 1440, height: 900, aside: 220, hamburger: false },
  laptop1376: { width: 1376, height: 768, aside: 220, hamburger: false },
  laptop1024: { width: 1024, height: 768, aside: 64, hamburger: false },
  tablet768: { width: 768, height: 1024, aside: 64, hamburger: false },
  mobile390: { width: 390, height: 844, aside: 0, hamburger: true },
};

const ROUTES = [
  { path: '/', heading: 'Dashboard' },
  { path: '/users', heading: '用户管理' },
  { path: '/products', heading: '商品管理' },
  { path: '/playground', heading: 'Engineering Playground' },
  { path: '/settings', heading: '系统设置' },
];

/** 页面内可见交互元素的可访问名称抽样 + 几何/断点指标。 */
const GEOMETRY_EXPR = `(() => {
  const header = document.querySelector('header');
  const main = document.querySelector('main#main');
  const aside = document.querySelector('aside');
  const hamburger = document.querySelector('button[aria-label="打开导航"]');
  const h1s = [...document.querySelectorAll('h1')].filter((h) => {
    const r = h.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  });
  const interactive = [...document.querySelectorAll(
    'button, a, [role="button"], [role="switch"], [role="combobox"]',
  )].filter((el) => {
    const r = el.getBoundingClientRect();
    const style = getComputedStyle(el);
    if (r.width === 0 || r.height === 0) return false;
    if (style.visibility === 'hidden' || style.display === 'none') return false;
    if (style.opacity === '0') return false;
    // aria-hidden 子树不对 AT 暴露，其中的元素不需要可访问名称。
    if (el.closest('[aria-hidden="true"]')) return false;
    // 近似 accname：自身 aria-label/title > 文本内容 > 未被 aria-hidden 遮蔽的
    // 后代 aria-label（name-from-content，如 Tabs 溢出按钮图标 "ellipsis"；
    // 折叠侧栏图标在 aria-hidden 容器内，不计入 → 已知项仍会命中）。
    const labeled = el.querySelector('[aria-label]');
    const descName =
      labeled && !labeled.closest('[aria-hidden="true"]')
        ? labeled.getAttribute('aria-label') || ''
        : '';
    const name = (
      el.getAttribute('aria-label') ||
      el.getAttribute('title') ||
      el.textContent ||
      descName
    ).trim();
    return name === '';
  });
  const inNav = interactive.filter((el) => el.closest('nav[aria-label="主导航"]'));
  const outsideNav = interactive.filter((el) => !el.closest('nav[aria-label="主导航"]'));
  return {
    innerWidth: window.innerWidth,
    scrollWidth: document.documentElement.scrollWidth,
    headerHeight: Math.round(header.getBoundingClientRect().height),
    headerPosition: getComputedStyle(header).position,
    mainHeight: Math.round(main.getBoundingClientRect().height),
    asideWidth: aside ? Math.round(aside.getBoundingClientRect().width) : 0,
    hamburgerShown: Boolean(hamburger) && hamburger.getBoundingClientRect().width > 0,
    h1Count: h1s.length,
    h1Text: h1s[0] ? h1s[0].textContent : null,
    unnamedCount: interactive.length,
    unnamedInNav: inNav.length,
    unnamedOutsideNav: outsideNav.length,
    unnamedSample: outsideNav.slice(0, 3).map((el) => el.outerHTML.slice(0, 120)),
  };
})()`;

/** Dashboard 计算样式：统计卡网格轨道数 + 图表容器高度（getComputedStyle 解析后实测）。 */
const DASHBOARD_GEOM_EXPR = `(() => {
  const grid = document.querySelector('[class*="statGrid"]');
  const chart = document.querySelector('[class*="chartArea"]');
  const tracks = grid
    ? getComputedStyle(grid).gridTemplateColumns.split(/\\s+/).filter((t) => t.endsWith('px'))
    : [];
  return {
    statCols: tracks.length,
    chartHeight: chart ? Math.round(Number.parseFloat(getComputedStyle(chart).height)) : 0,
  };
})()`;

/** 对比度抽样：文字色 vs 有效背景（向上走祖先，alpha≥0.99 才算），WCAG ratio。 */
const CONTRAST_EXPR = `(() => {
  const parse = (c) => {
    const m = c.match(/rgba?\\(([^)]+)\\)/);
    if (!m) return null;
    const p = m[1].split(',').map(Number);
    return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 };
  };
  const lum = ({ r, g, b }) => {
    const f = (v) => {
      const s = v / 255;
      return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
    };
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  };
  const bgOf = (el) => {
    let node = el;
    while (node) {
      const c = parse(getComputedStyle(node).backgroundColor);
      if (c && c.a >= 0.99) return c;
      node = node.parentElement;
    }
    return { r: 255, g: 255, b: 255, a: 1 };
  };
  const ratio = (el) => {
    const fg = parse(getComputedStyle(el).color);
    if (!fg || fg.a < 0.99) return null;
    const bg = bgOf(el);
    const l1 = lum(fg);
    const l2 = lum(bg);
    const [hi, lo] = l1 > l2 ? [l1, l2] : [l2, l1];
    return Math.round(((hi + 0.05) / (lo + 0.05)) * 10000) / 10000;
  };
  const targets = [];
  const h1 = document.querySelector('h1');
  if (h1) targets.push(['h1', h1]);
  const mainP = [...document.querySelectorAll('main p')].find(
    (p) => p.textContent.trim() && !p.closest('[aria-live]'),
  );
  if (mainP) targets.push(['main-p', mainP]);
  const navSel = document.querySelector('nav[aria-label="主导航"] a[aria-current="page"]');
  if (navSel) targets.push(['nav-selected', navSel]);
  const btn = [...document.querySelectorAll('main button')].find(
    (b) =>
      !b.disabled &&
      b.getBoundingClientRect().width > 0 &&
      // 跳过 visibility:hidden / opacity:0 的装饰按钮（如 Input 清除图标）。
      b.checkVisibility({ visibilityProperty: true, opacityProperty: true }),
  );
  if (btn) targets.push(['main-button', btn]);
  return targets.map(([label, el]) => ({
    label,
    ratio: ratio(el),
    color: getComputedStyle(el).color,
    text: (el.textContent || '').trim().slice(0, 24),
  }));
})()`;

/** 计算 transitionDuration（ms）最大值（元素级，跳过 0s）。 */
const MAX_TRANSITION_EXPR = `(() => {
  const toMs = (token) => {
    const v = token.trim();
    if (!v) return 0;
    if (v.endsWith('ms')) return Number.parseFloat(v);
    if (v.endsWith('s')) return Number.parseFloat(v) * 1000;
    return 0;
  };
  let max = 0;
  for (const el of document.querySelectorAll('#root *')) {
    const raw = getComputedStyle(el).transitionDuration;
    for (const part of raw.split(',')) {
      const ms = toMs(part);
      if (ms > max) max = ms;
    }
  }
  return max;
})()`;

function tabOnce(session) {
  const keyParams = {
    key: 'Tab',
    code: 'Tab',
    windowsVirtualKeyCode: 9,
    nativeVirtualKeyCode: 9,
  };
  return session
    .send('Input.dispatchKeyEvent', { type: 'rawKeyDown', ...keyParams })
    .then(() => session.send('Input.dispatchKeyEvent', { type: 'keyUp', ...keyParams }));
}

const FOCUS_STATE_EXPR = `(() => {
  const el = document.activeElement;
  if (!el) return null;
  const style = getComputedStyle(el);
  const r = el.getBoundingClientRect();
  return {
    tag: el.tagName,
    className: typeof el.className === 'string' ? el.className : '',
    text: (el.textContent || '').trim().slice(0, 24),
    href: el.getAttribute('href'),
    rectTop: Math.round(r.top),
    rectWidth: Math.round(r.width),
    outlineStyle: style.outlineStyle,
    outlineWidth: style.outlineWidth,
    outlineColor: style.outlineColor,
  };
})()`;

describe('UI-08 五页多视口回归（headless Chrome + CDP）', () => {
  let browser = null;
  let session = null;
  let devServer = null;

  before(async () => {
    // --bypass-lock：Vite 8 的 vite:command-lock 禁止同项目并发 dev server，
    // 与 shell-acceptance（5273/5274）并行跑时会让后启动的进程直接退出。
    assert.ok(
      existsSync(join(root, 'node_modules', '.bin', 'vite')),
      'vite 可执行文件缺失（先 npm ci）',
    );
    devServer = spawn(
      join(root, 'node_modules', '.bin', 'vite'),
      ['--port', '5275', '--strictPort', '--bypass-lock'],
      { cwd: root, stdio: 'ignore' },
    );
    await waitFor(
      async () => {
        const res = await globalThis.fetch(`${BASE_URL}/`).catch(() => null);
        return Boolean(res && res.ok);
      },
      { timeoutMs: 60_000, label: 'vite dev (5275) 就绪' },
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
        label: 'vite dev (5275) 退出',
      }).catch(() => devServer.kill('SIGKILL'));
    }
  });

  test(
    'AC-5: 5 路由 × 6 视口几何回归（溢出/唯一 h1/Header/断点/可访问名称）+ 1440 对比度抽样',
    { timeout: 300_000 },
    async (t) => {
      const contrastLines = [];
      for (const { path, heading } of ROUTES) {
        for (const [name, vp] of Object.entries(REGRESSION_VIEWPORTS)) {
          await openShellPage(session, BASE_URL, path, vp);
          const metrics = await session.evaluate(GEOMETRY_EXPR);
          t.diagnostic(`${path} @ ${name}: ${JSON.stringify(metrics)}`);
          assert.equal(
            metrics.scrollWidth,
            metrics.innerWidth,
            `${path} @ ${name} 无横向溢出（${metrics.scrollWidth} == ${metrics.innerWidth}）`,
          );
          assert.equal(metrics.h1Count, 1, `${path} @ ${name} 可见 h1 唯一`);
          assert.equal(metrics.h1Text, heading, `${path} @ ${name} h1 文案`);
          assert.ok(metrics.mainHeight > 200, `${path} @ ${name} 主内容高度 ${metrics.mainHeight}`);
          assert.equal(metrics.headerHeight, 64, `${path} @ ${name} Header 64`);
          assert.equal(metrics.headerPosition, 'sticky', `${path} @ ${name} Header sticky`);
          assert.equal(metrics.asideWidth, vp.aside, `${path} @ ${name} 侧栏宽度`);
          assert.equal(metrics.hamburgerShown, vp.hamburger, `${path} @ ${name} 汉堡可见性`);
          assert.equal(
            metrics.unnamedOutsideNav,
            0,
            `${path} @ ${name} 主内容区可见交互元素均有可访问名称，缺失：${JSON.stringify(metrics.unnamedSample)}`,
          );
          if (vp.aside === 64) {
            // 已知项（UI-02 SidebarNav 范围，非 UI-08 改动面）：折叠侧栏仅渲染图标，
            // 文字名靠 Hover Tooltip，无 aria-label → 文档在案 5 项
            // （docs/ui-review/README「已知项 1」unnamedInNav=5），固定计数断言防回归。
            assert.equal(
              metrics.unnamedInNav,
              5,
              `${path} @ ${name} 折叠侧栏导航无文字名应为已知 5 项，实测 ${metrics.unnamedInNav}`,
            );
          } else {
            assert.equal(
              metrics.unnamedCount,
              0,
              `${path} @ ${name} 可见交互元素均有可访问名称，缺失：${JSON.stringify(metrics.unnamedSample)}`,
            );
          }

          if (path === '/') {
            // 统计卡网格 4/2/1 + 图表容器 320/280/240（spec §4.3）：getComputedStyle
            // 实测，替代 dashboard.test.mjs 原先的源码/less 字符串断言（打回 minor 11）。
            await waitFor(
              () => session.evaluate(`document.querySelector('[class*="chartArea"]') !== null`),
              { label: `${path} @ ${name} 趋势图容器就绪` },
            );
            const dash = await session.evaluate(DASHBOARD_GEOM_EXPR);
            const expectCols = vp.width >= 1200 ? 4 : vp.width >= 768 ? 2 : 1;
            const expectHeight = vp.width >= 1200 ? 320 : vp.width >= 768 ? 280 : 240;
            assert.equal(
              dash.statCols,
              expectCols,
              `${path} @ ${name} 统计卡网格应 ${expectCols} 列，实测 ${dash.statCols}`,
            );
            // 高度容差 ±4px：全局 border-box 下 getComputedStyle 的 height 取内容高（320−2×1px 边框）。
            assert.ok(
              Math.abs(dash.chartHeight - expectHeight) <= 4,
              `${path} @ ${name} 图表容器高度应 ${expectHeight}px，实测 ${dash.chartHeight}px`,
            );
          }

          if (name === 'desktop1440') {
            const samples = await session.evaluate(CONTRAST_EXPR);
            assert.ok(samples.length >= 3, `${path} @ 1440 对比度抽样点不足`);
            for (const s of samples) {
              assert.ok(
                s.ratio !== null && s.ratio >= 4.5,
                `${path} @ 1440 ${s.label} 对比度 ${s.ratio}（${s.color} / "${s.text}"）应 ≥ 4.5`,
              );
            }
            contrastLines.push(`${path}: ${JSON.stringify(samples)}`);
          }
        }
      }
      t.diagnostic(`对比度抽样（1440）：${contrastLines.join(' | ')}`);
    },
  );

  test(
    'AC-5: 键盘焦点 — Tab 首站 skip-link 可见 + 2px 实线焦点环，继续 Tab 进入页面',
    { timeout: 120_000 },
    async (t) => {
      for (const { path } of ROUTES) {
        await openShellPage(session, BASE_URL, path, REGRESSION_VIEWPORTS.desktop1440);
        await session.evaluate(`document.activeElement && document.activeElement.blur(); true`);

        await tabOnce(session);
        const first = await session.evaluate(FOCUS_STATE_EXPR);
        t.diagnostic(`${path} Tab#1: ${JSON.stringify(first)}`);
        assert.ok(first, `${path} Tab#1 应有焦点元素`);
        assert.ok(
          first.className.includes('skip-link'),
          `${path} Tab#1 应落在 skip-link，实际 ${first.tag}.${first.className}`,
        );
        assert.ok(first.rectTop >= 0, `${path} skip-link 聚焦后应可见（top ${first.rectTop} ≥ 0）`);
        assert.equal(first.outlineStyle, 'solid', `${path} skip-link 焦点环实线`);
        assert.equal(first.outlineWidth, '2px', `${path} skip-link 焦点环 2px`);

        await tabOnce(session);
        const second = await session.evaluate(FOCUS_STATE_EXPR);
        t.diagnostic(`${path} Tab#2: ${JSON.stringify(second)}`);
        assert.ok(second, `${path} Tab#2 应有焦点元素`);
        assert.ok(
          second.className !== first.className || second.text !== first.text,
          `${path} Tab#2 焦点应离开 skip-link`,
        );
        assert.ok(
          second.tag === 'A' || second.tag === 'BUTTON',
          `${path} Tab#2 应到首个可交互元素`,
        );
        assert.equal(second.outlineStyle, 'solid', `${path} 焦点环实线`);
        assert.equal(second.outlineWidth, '2px', `${path} 焦点环 2px`);
        assert.ok(
          second.outlineColor === 'rgb(37, 99, 235)' ||
            second.outlineColor === 'rgb(147, 197, 253)',
          `${path} 焦点环颜色 ${second.outlineColor}（浅面 #2563EB / 深面 #93C5FD）`,
        );
      }
    },
  );

  test(
    'AC-5: 设置页交互 — 即时生效（含侧栏联动）+ localStorage 持久化 + message 反馈 + 恢复默认二次确认',
    { timeout: 180_000 },
    async (t) => {
      await openShellPage(session, BASE_URL, '/settings', REGRESSION_VIEWPORTS.desktop1440);

      // 外观：切到「跟随系统」
      await session.evaluate(`(() => {
        const input = document.querySelector('.ant-radio-group input[value="system"]');
        if (!input) throw new Error('未找到「跟随系统」单选');
        input.click();
        return true;
      })()`);
      await waitFor(
        () =>
          session.evaluate(
            `[...document.querySelectorAll('.ant-message')].some((el) => el.textContent.includes('已应用'))`,
          ),
        { label: 'message「已应用」' },
      );
      // aria-live 播报带时间戳（打回 minor 11：内容随每次变更变化，读屏才会重播）。
      assert.ok(
        await session.evaluate(
          `[...document.querySelectorAll('[aria-live="polite"]')].some((el) =>
            /^已应用 \\d{2}:\\d{2}:\\d{2}/.test(el.textContent.trim()))`,
        ),
        '主题切换后 aria-live 应播报「已应用 HH:mm:ss」',
      );
      const themeState = await session.evaluate(`(() => ({
        stored: localStorage.getItem('rsl:theme-mode'),
        preview: [...document.querySelectorAll('span')].some(
          (s) => s.textContent === '跟随系统（当前浅色）',
        ),
      }))()`);
      t.diagnostic(`主题切换后: ${JSON.stringify(themeState)}`);
      assert.equal(themeState.stored, 'system', 'rsl:theme-mode 应写入 system');
      assert.ok(themeState.preview, '预览卡应显示「跟随系统（当前浅色）」');

      // 布局：默认折叠侧栏 Switch
      await session.evaluate(`document.querySelector('.ant-switch').click(); true`);
      await waitFor(
        () => session.evaluate(`localStorage.getItem('rsl:sidebar-collapsed') === 'true'`),
        { label: 'rsl:sidebar-collapsed = true' },
      );
      const collapseState = await session.evaluate(`(() => ({
        preview: [...document.querySelectorAll('span')].some((s) => s.textContent === '折叠'),
        mini: Boolean(document.querySelector('[class*="miniSidebarCollapsed"]')),
      }))()`);
      t.diagnostic(`侧栏折叠后: ${JSON.stringify(collapseState)}`);
      assert.ok(collapseState.preview, '预览卡侧栏应显示「折叠」');
      assert.ok(collapseState.mini, '迷你侧栏示意应切换为折叠形态');

      // 侧栏联动（AC-5）：设置页 Switch 与 Shell 头部按钮写同一 store ——
      // 即时生效不止预览卡，实际 aside 应同步折叠（1440 → 64px）。
      await waitFor(
        () =>
          session.evaluate(
            `Math.round(document.querySelector('aside')?.getBoundingClientRect().width ?? -1) === 64`,
          ),
        { label: 'Shell 侧栏联动折叠到 64px' },
      );

      // 密度：Select 选「紧凑」（rc-select 在 root 上监听 mousedown 开下拉）
      await session.evaluate(`(() => {
        const select = document.querySelector('main .ant-select');
        if (!select) throw new Error('未找到密度 Select');
        const init = { bubbles: true, cancelable: true, view: window };
        select.dispatchEvent(new MouseEvent('mousedown', init));
        select.dispatchEvent(new MouseEvent('mouseup', init));
        select.dispatchEvent(new MouseEvent('click', init));
        return true;
      })()`);
      await waitFor(
        () => session.evaluate(`document.querySelector('.ant-select-dropdown') !== null`),
        {
          label: '密度下拉打开',
        },
      );
      await session.evaluate(`(() => {
        const option = [...document.querySelectorAll('.ant-select-item-option')].find(
          (el) => el.textContent.includes('紧凑'),
        );
        if (!option) throw new Error('未找到「紧凑」选项');
        option.click();
        return true;
      })()`);
      await waitFor(
        () => session.evaluate(`localStorage.getItem('rsl:table-density') === 'compact'`),
        { label: 'rsl:table-density = compact' },
      );
      const densityState = await session.evaluate(`(() => ({
        preview: [...document.querySelectorAll('span')].some((s) => s.textContent === '紧凑'),
        attr: document.querySelector('[data-density]')?.getAttribute('data-density') ?? null,
      }))()`);
      t.diagnostic(`密度切换后: ${JSON.stringify(densityState)}`);
      assert.equal(densityState.attr, 'compact', '预览卡 data-density 应为 compact');
      assert.ok(densityState.preview, '预览卡密度应显示「紧凑」');

      // 恢复默认：页头按钮 → ConfirmDialog → 确认
      await session.evaluate(`(() => {
        const btn = [...document.querySelectorAll('main button')].find(
          (b) => b.textContent.includes('恢复默认'),
        );
        if (!btn) throw new Error('未找到页头「恢复默认」按钮');
        btn.click();
        return true;
      })()`);
      await waitFor(() => session.evaluate(`document.querySelector('.ant-modal') !== null`), {
        label: '恢复默认确认弹窗',
      });
      await session.evaluate(`(() => {
        const btn = [...document.querySelectorAll('.ant-modal button')].find(
          (b) => b.textContent.includes('恢复默认'),
        );
        if (!btn) throw new Error('弹窗内未找到确认按钮');
        btn.click();
        return true;
      })()`);
      await waitFor(
        () =>
          session.evaluate(
            `localStorage.getItem('rsl:sidebar-collapsed') === 'false'` +
              ` && localStorage.getItem('rsl:theme-mode') === 'light'` +
              ` && localStorage.getItem('rsl:table-density') === 'default'`,
          ),
        { label: '三键回出厂值' },
      );
      // 联动复位（AC-5）：恢复默认后 aside 同步回到 1440 展开态 220px。
      await waitFor(
        () =>
          session.evaluate(
            `Math.round(document.querySelector('aside')?.getBoundingClientRect().width ?? -1) === 220`,
          ),
        { label: '恢复默认后侧栏联动回 220px' },
      );
      await waitFor(
        () =>
          session.evaluate(
            `[...document.querySelectorAll('.ant-message')].some((el) => el.textContent.includes('已恢复默认'))`,
          ),
        { label: 'message「已恢复默认」' },
      );
      // aria-live 播报带时间戳（打回 minor 11：内容随每次变更变化，读屏才会重播）。
      assert.ok(
        await session.evaluate(
          `[...document.querySelectorAll('[aria-live="polite"]')].some((el) =>
            /^已恢复默认 \\d{2}:\\d{2}:\\d{2}/.test(el.textContent.trim()))`,
        ),
        '恢复默认后 aria-live 应播报「已恢复默认 HH:mm:ss」',
      );
      // antd Modal 关闭后节点仍在 DOM（仅隐藏），且有退场动画——按可见性判定。
      await waitFor(
        () =>
          session.evaluate(`(() => {
            const m = document.querySelector('.ant-modal');
            if (!m) return true;
            const wrap = m.closest('.ant-modal-wrap') ?? m;
            const s = getComputedStyle(wrap);
            const r = wrap.getBoundingClientRect();
            return s.display === 'none' || s.visibility === 'hidden' || r.height === 0;
          })()`),
        { label: '确认后弹窗关闭（可见性）' },
      );
      const resetState = await session.evaluate(`(() => {
        const modal = document.querySelector('.ant-modal');
        const wrap = modal?.closest('.ant-modal-wrap') ?? modal;
        const ms = wrap ? getComputedStyle(wrap) : null;
        const mr = wrap?.getBoundingClientRect();
        return {
        modalClosed:
          !modal ||
          ms?.display === 'none' ||
          ms?.visibility === 'hidden' ||
          (mr?.height ?? 0) === 0,
        themeLight: [...document.querySelectorAll('span')].some((s) => s.textContent === '浅色'),
        sideExpanded: [...document.querySelectorAll('span')].some((s) => s.textContent === '展开'),
        densityDefault: document.querySelector('[data-density]')?.getAttribute('data-density'),
        };
      })()`);
      t.diagnostic(`恢复默认后: ${JSON.stringify(resetState)}`);
      assert.ok(resetState.modalClosed, '确认后弹窗应关闭');
      assert.ok(resetState.themeLight, '主题预览应回「浅色」');
      assert.ok(resetState.sideExpanded, '侧栏预览应回「展开」');
      assert.equal(resetState.densityDefault, 'default', '密度预览应回默认');

      // 390 触控区域 ≥36px（wireframe §5）
      await openShellPage(session, BASE_URL, '/settings', REGRESSION_VIEWPORTS.mobile390);
      const touch = await session.evaluate(`(() => {
        const radios = [...document.querySelectorAll('.ant-radio-wrapper')].map((el) =>
          Math.round(el.getBoundingClientRect().height),
        );
        const sw = document.querySelector('.ant-switch');
        const sr = sw.getBoundingClientRect();
        const probeY = sr.top - 3;
        const hit = document.elementFromPoint(sr.left + sr.width / 2, probeY);
        const select = document.querySelector('main .ant-select');
        return {
          radioHeights: radios,
          switchHeight: Math.round(sr.height),
          switchHitAbove: hit === sw || sw.contains(hit),
          selectHeight: Math.round(select.getBoundingClientRect().height),
        };
      })()`);
      t.diagnostic(`390 触控: ${JSON.stringify(touch)}`);
      for (const h of touch.radioHeights) {
        assert.ok(h >= 36, `390 单选触控高度 ${h} ≥ 36`);
      }
      assert.ok(touch.switchHitAbove, '390 Switch 上方 3px 命中区应命中 Switch（伪元素扩展）');
      assert.ok(touch.selectHeight >= 36, `390 Select 高度 ${touch.selectHeight} ≥ 36`);
    },
  );

  test(
    'AC-5: reduced-motion — emulate 后 transition-duration 收敛到 0.01ms',
    { timeout: 90_000 },
    async (t) => {
      await openShellPage(session, BASE_URL, '/settings', REGRESSION_VIEWPORTS.desktop1440);
      const before = await session.evaluate(MAX_TRANSITION_EXPR);
      t.diagnostic(`reduced-motion 前 max transitionDuration: ${before}ms`);
      assert.ok(before > 10, `默认应有非零过渡（${before}ms > 10ms）`);

      await session.send('Emulation.setEmulatedMedia', {
        features: [{ name: 'prefers-reduced-motion', value: 'reduce' }],
      });
      const after = await session.evaluate(MAX_TRANSITION_EXPR);
      t.diagnostic(`reduced-motion 后 max transitionDuration: ${after}ms`);
      assert.ok(after < 1, `reduce 下过渡应收敛（${after}ms < 1ms）`);

      await session.send('Emulation.setEmulatedMedia', {
        features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }],
      });
      const restored = await session.evaluate(MAX_TRANSITION_EXPR);
      t.diagnostic(`恢复 no-preference 后: ${restored}ms`);
      assert.ok(restored > 10, `恢复后过渡应回到非零（${restored}ms）`);
    },
  );
});
