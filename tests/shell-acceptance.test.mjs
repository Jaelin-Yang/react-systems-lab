/**
 * BETE-21 / UI-02 应用 Shell 与响应式全局布局 验收测试（QA 维护，仅测试代码）。
 * 运行：npm test（node --test，Node 内置测试运行器，零新增依赖）。
 *
 * 对应 issue 验收清单 9 项（AC-1..AC-9）：
 *  AC-1 五个路由在统一 Shell 中打开、404 有页面（静态配置 + 浏览器实测）
 *  AC-2 Sidebar/Header 不遮挡页面内容（静态样式 + 浏览器几何实测）
 *  AC-3 桌面/窄屏布局符合 spec §3/§4（断点定义 + 四视口侧栏行为）
 *  AC-4 dev server 下刷新子路由正常（真实起 vite dev，curl 等价 fetch）
 *  AC-5 导航选中/悬停/焦点三态 + Tab 键盘可达（静态 + CDP 真实键盘/鼠标）
 *  AC-6 折叠与窄屏 Drawer 导航可用（静态 + CDP 真实点击）
 *  AC-7 lint / typecheck / build / prettier 全绿（真实运行）
 *  AC-8 四视口计算样式实测（headless Chrome + CDP，诊断输出真实数值）
 *  AC-9 src/ 零 !important
 *
 * 浏览器依赖：本机 Chrome（可用 QA_CHROME_PATH 覆盖路径）；缺失时浏览器组直接失败，
 * 不静默跳过（禁止伪称已测）。
 */
import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  QaBrowser,
  VIEWPORTS,
  openShellPage,
  reloadShell,
  waitFor,
} from './helpers/cdp-client.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

function run(cmd, args) {
  return execFileSync(cmd, args, { cwd: root, encoding: 'utf8', stdio: 'pipe' });
}

function readSrc(rel) {
  return readFileSync(join(root, rel), 'utf8');
}

/** 递归收集 src/ 下指定后缀文件 */
function srcFiles(exts) {
  const out = [];
  const walk = (dir) => {
    for (const name of readdirSync(dir)) {
      const p = join(dir, name);
      if (statSync(p).isDirectory()) walk(p);
      else if (exts.some((e) => name.endsWith(e))) out.push(p);
    }
  };
  walk(join(root, 'src'));
  return out;
}

/** 去掉 CSS/TS 注释，避免注释里的示例值造成误报 */
function stripComments(text) {
  return text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
}

// ── AC-1（静态）：路由骨架 ───────────────────────────────────────
test('AC-1: 路由配置含 5 条一级路由 + 404，且共用 ShellLayout', () => {
  const source = readSrc('src/app/router/index.tsx');
  assert.match(source, /element:\s*<ShellLayout\s*\/>/, '五个路由应挂在 ShellLayout 下');
  for (const path of ['/', '/users', '/products', '/playground', '/settings']) {
    const escaped = path.replace(/\//g, '\\/');
    assert.match(source, new RegExp(`path: '${escaped}'`), `缺少路由 ${path}`);
  }
  assert.match(source, /path: '\*'/, '缺少 404 兜底路由');
  assert.match(source, /NotFoundPage/, '404 页面未接入');
  for (const file of [
    'src/features/dashboard/DashboardPage.tsx',
    'src/features/users/UsersPage.tsx',
    'src/features/products/ProductsPage.tsx',
    'src/features/playground/PlaygroundPage.tsx',
    'src/features/settings/SettingsPage.tsx',
    'src/app/router/NotFoundPage.tsx',
  ]) {
    assert.ok(existsSync(join(root, file)), `缺少页面文件 ${file}`);
  }
  const notFound = readSrc('src/app/router/NotFoundPage.tsx');
  assert.match(notFound, />404</, '404 页应展示 404 标题');
  assert.match(notFound, /您访问的页面不存在或已被移动/, '404 页应有提示文案');
  assert.match(notFound, /返回 Dashboard/, '404 页应有返回入口');
});

// ── AC-2（静态）：布局让位，不遮挡 ───────────────────────────────
test('AC-2: Sidebar 固定槽位 + 主体 margin-left 让位，Header sticky 无阴影', () => {
  const layout = stripComments(readSrc('src/app/layouts/ShellLayout.module.less'));
  assert.match(layout, /\.sidebarSlot\s*{[^}]*position:\s*fixed/s, '侧栏为固定槽位');
  assert.match(
    layout,
    /\.body\s*{[^}]*margin-left:\s*var\(--sidebar-current-width\)/s,
    '主内容区必须按侧栏宽度让位',
  );
  const header = stripComments(readSrc('src/app/layouts/Header.module.less'));
  assert.match(header, /\.header\s*{[^}]*position:\s*sticky/s, 'Header sticky 仍在文档流内');
  assert.match(header, /border-bottom:\s*1px\s+solid/, 'Header 1px 下缘分割线');
  assert.ok(!/box-shadow/.test(header), 'Header 不应有 box-shadow');
});

// ── AC-3（静态）：断点定义符合 spec §4 ───────────────────────────
test('AC-3: 断点常量与媒体查询符合 spec §4（<768 / 768–1199 / ≥1200）', () => {
  const mq = readSrc('src/hooks/useMediaQuery.ts');
  assert.match(mq, /QUERY_MOBILE\s*=\s*'\(max-width: 767px\)'/);
  assert.match(mq, /QUERY_TABLET\s*=\s*'\(min-width: 768px\) and \(max-width: 1199px\)'/);
  assert.match(mq, /QUERY_DESKTOP\s*=\s*'\(min-width: 1200px\)'/);
  const layout = readSrc('src/app/layouts/ShellLayout.module.less');
  assert.match(layout, /@media \(max-width: 1199px\)/, '平板内边距断点');
  assert.match(layout, /@media \(max-width: 767px\)/, '移动断点（侧栏隐藏）');
  const header = readSrc('src/app/layouts/Header.module.less');
  assert.match(
    header,
    /@media \(max-width: 767px\)[\s\S]*?\.hamburger\s*{[\s\S]*?display:\s*inline-flex/,
    '汉堡按钮仅 <768 显示',
  );
});

// ── AC-5（静态）：三态与键盘可达的实现痕迹 ───────────────────────
test('AC-5: NavLink + aria-current + hover/focus-visible 三态样式与 skip-link', () => {
  const nav = readSrc('src/app/layouts/SidebarNav.tsx');
  assert.match(nav, /NavLink/, '导航使用 NavLink');
  assert.match(nav, /aria-label="主导航"/, 'nav 应有可访问名称');
  const styles = stripComments(readSrc('src/app/layouts/SidebarNav.module.less'));
  assert.match(
    styles,
    /\.navLink:hover:not\(\[aria-current='page'\]\)\s*{[^}]*var\(--sidebar-hover-bg\)/s,
    'hover 态',
  );
  assert.match(
    styles,
    /\.navLink\[aria-current='page'\]\s*{[^}]*var\(--sidebar-selected-bg\)/s,
    '选中态',
  );
  assert.match(
    styles,
    /\.navLink:focus-visible\s*{[^}]*outline:\s*2px solid var\(--sidebar-focus-ring\)/s,
    '焦点态（深色面焦点环）',
  );
  const tokens = readSrc('src/styles/tokens.css');
  assert.match(tokens, /--sidebar-focus-ring:\s*#93c5fd/i, '焦点环 #93C5FD');
  assert.match(tokens, /--blue-600:\s*#2563eb/i, '选中蓝 #2563EB');
  assert.match(readSrc('src/app/layouts/ShellLayout.tsx'), /skip-link/, 'skip-link 键盘首站');
});

// ── AC-6（静态）：折叠 / Drawer 实现痕迹 ─────────────────────────
test('AC-6: 汉堡 aria-expanded + antd Drawer + 折叠状态持久化', () => {
  const header = readSrc('src/app/layouts/Header.tsx');
  assert.match(header, /aria-label="打开导航"/, '汉堡按钮可访问名称');
  assert.match(header, /aria-expanded=\{navOpen\}/, '汉堡按钮暴露展开状态');
  const shell = readSrc('src/app/layouts/ShellLayout.tsx');
  assert.match(shell, /import \{ Drawer \} from 'antd'/, '窄屏用 antd Drawer');
  // T14：折叠状态经全局 store 持久化（三个 legacy 键读写收敛在 stores/prefsStore）。
  assert.match(shell, /usePrefsStore/, '折叠状态走全局 store（T14 迁移）');
  assert.match(shell, /sidebarCollapsed/, '应读 store 的 sidebarCollapsed 字段');
  assert.ok(
    !/localStorage\s*\.\s*(getItem|setItem|removeItem)/.test(shell),
    'ShellLayout 不应再直接读写存储（清零裁定 2）',
  );
  const sidebar = readSrc('src/app/layouts/Sidebar.tsx');
  assert.match(sidebar, /aria-label=\{toggleLabel\}/, '折叠按钮可访问');
  assert.match(sidebar, /Tooltip/, '折叠态图标有 Tooltip');
});

// ── AC-9：零 !important ──────────────────────────────────────────
test('AC-9: grep -rn "!important" src/ 零命中', () => {
  const hits = srcFiles(['.css', '.less', '.ts', '.tsx']).filter((f) =>
    readFileSync(f, 'utf8').includes('!important'),
  );
  assert.deepEqual(hits, []);
});

// ── AC-4：dev server 下子路由刷新 ────────────────────────────────
test('AC-4: dev server 下刷新子路由返回 SPA index.html', { timeout: 120_000 }, async () => {
  const viteBin = join(root, 'node_modules', '.bin', 'vite');
  assert.ok(existsSync(viteBin), 'vite 可执行文件缺失（先 npm ci）');
  // --bypass-lock：Vite 8 的 vite:command-lock 禁止同项目并发 dev server，
  // 与 ui-regression（5275）等并行套件同时跑时会让本进程直接退出。
  const devServer = spawn(viteBin, ['--port', '5273', '--strictPort', '--bypass-lock'], {
    cwd: root,
    stdio: 'ignore',
  });
  try {
    await waitFor(
      async () => {
        const res = await globalThis.fetch('http://127.0.0.1:5273/').catch(() => null);
        return Boolean(res && res.ok);
      },
      { timeoutMs: 60_000, label: 'vite dev (5273) 就绪' },
    );
    for (const path of ['/users', '/products', '/settings']) {
      const res = await globalThis.fetch(`http://127.0.0.1:5273${path}`);
      assert.equal(res.status, 200, `${path} 刷新应 200`);
      const html = await res.text();
      assert.match(html, /<div id="root">/, `${path} 应返回 index.html`);
      assert.match(html, /src\/main\.tsx/, `${path} 应返回 SPA shell 而非服务端 404`);
    }
  } finally {
    devServer.kill('SIGTERM');
    await waitFor(() => devServer.exitCode !== null, {
      timeoutMs: 5_000,
      label: 'vite dev 退出',
    }).catch(() => devServer.kill('SIGKILL'));
  }
});

// ── AC-7：工具链全绿 ─────────────────────────────────────────────
test('AC-7: npm run lint 通过', { timeout: 120_000 }, () => {
  run('npm', ['run', 'lint']);
});

test('AC-7: npm run typecheck 通过', { timeout: 120_000 }, () => {
  run('npm', ['run', 'typecheck']);
});

test('AC-7: npx prettier --check . 通过', { timeout: 120_000 }, () => {
  run('npx', ['prettier', '--check', '.']);
});

test(
  'AC-7: vite build 通过（outDir 指向临时目录，避免与并行套件写 dist 冲突）',
  { timeout: 180_000 },
  () => {
    const tmp = mkdtempSync(join(tmpdir(), 'rsl-qa-build-'));
    try {
      run('npx', ['vite', 'build', '--outDir', join(tmp, 'dist'), '--emptyOutDir']);
    } finally {
      rmSync(tmp, { recursive: true, force: true });
    }
  },
);

// ── AC-1/2/3/5/6/8：浏览器实测（headless Chrome + CDP） ─────────
describe('浏览器实测（headless Chrome + CDP）', () => {
  const BASE_URL = 'http://127.0.0.1:5274';
  let browser = null;
  let session = null;
  let devServer = null;

  before(async () => {
    // 与 AC-4 的 5273 独立，互不影响；用例间不共享服务器生命周期责任。
    // --bypass-lock 同 AC-4：允许与其他套件（ui-regression 5275）的 dev server 并存。
    devServer = spawn(
      join(root, 'node_modules', '.bin', 'vite'),
      ['--port', '5274', '--strictPort', '--bypass-lock'],
      { cwd: root, stdio: 'ignore' },
    );
    await waitFor(
      async () => {
        const res = await globalThis.fetch(`${BASE_URL}/`).catch(() => null);
        return Boolean(res && res.ok);
      },
      { timeoutMs: 60_000, label: 'vite dev (5274) 就绪' },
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
        label: 'vite dev (5274) 退出',
      }).catch(() => devServer.kill('SIGKILL'));
    }
  });

  test('AC-1: 五个路由在统一 Shell 中打开，未知路由显示 404', { timeout: 120_000 }, async () => {
    const pages = [
      { path: '/', heading: 'Dashboard' },
      { path: '/users', heading: '用户管理' },
      { path: '/products', heading: '商品管理' },
      { path: '/playground', heading: 'Engineering Playground' },
      { path: '/settings', heading: '系统设置' },
    ];
    for (const { path, heading } of pages) {
      await openShellPage(session, BASE_URL, path, VIEWPORTS.desktop1440);
      await waitFor(
        () =>
          session.evaluate(
            `document.querySelector('h1')?.textContent === ${JSON.stringify(heading)}`,
          ),
        { label: `h1 于 ${path}` },
      );
      const shellOk = await session.evaluate(`(() => {
        const header = document.querySelector('header');
        const nav = document.querySelector('nav[aria-label="主导航"]');
        const main = document.querySelector('main#main');
        return Boolean(header && nav && main);
      })()`);
      assert.ok(shellOk, `${path} 应渲染统一 Shell（header + 主导航 + 主内容）`);
    }
    await openShellPage(session, BASE_URL, '/no-such-page', VIEWPORTS.desktop1440);
    await waitFor(() => session.evaluate(`document.querySelector('h1')?.textContent === '404'`), {
      label: '404 标题',
    });
    const notFound = await session.evaluate(`(() => ({
      hint: document.body.innerText.includes('您访问的页面不存在或已被移动'),
      back: [...document.querySelectorAll('button')].some((b) => b.textContent.includes('返回 Dashboard')),
      nav: Boolean(document.querySelector('nav[aria-label="主导航"]')),
    }))()`);
    assert.ok(notFound.hint, '404 应有提示文案');
    assert.ok(notFound.back, '404 应有返回入口');
    assert.ok(notFound.nav, '404 也应在统一 Shell 内');
  });

  test(
    'AC-2: Sidebar/Header 不遮挡页面内容（1440 与 390 几何实测）',
    { timeout: 90_000 },
    async () => {
      await openShellPage(session, BASE_URL, '/users', VIEWPORTS.desktop1440);
      const desktop = await session.evaluate(`(() => {
      const aside = document.querySelector('aside');
      const header = document.querySelector('header');
      const main = document.querySelector('main#main');
      return {
        asideRight: aside.getBoundingClientRect().right,
        mainLeft: main.getBoundingClientRect().left,
        headerBottom: header.getBoundingClientRect().bottom,
        mainTop: main.getBoundingClientRect().top,
        headerPosition: getComputedStyle(header).position,
      };
    })()`);
      assert.ok(
        desktop.mainLeft >= desktop.asideRight - 1,
        `主内容 left(${desktop.mainLeft}) 应 ≥ 侧栏右缘(${desktop.asideRight})`,
      );
      assert.ok(
        desktop.mainTop >= desktop.headerBottom - 1,
        `主内容 top(${desktop.mainTop}) 应 ≥ Header 下缘(${desktop.headerBottom})`,
      );
      assert.equal(desktop.headerPosition, 'sticky');

      await openShellPage(session, BASE_URL, '/users', VIEWPORTS.mobile390);
      const mobile = await session.evaluate(`(() => {
      const header = document.querySelector('header');
      const main = document.querySelector('main#main');
      return {
        hasAside: Boolean(document.querySelector('aside')),
        mainLeft: main.getBoundingClientRect().left,
        mainTop: main.getBoundingClientRect().top,
        headerBottom: header.getBoundingClientRect().bottom,
        hamburgerWidth: document.querySelector('button[aria-label="打开导航"]')?.getBoundingClientRect().width ?? 0,
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
      };
    })()`);
      assert.equal(mobile.hasAside, false, '390 不应有常驻侧栏');
      assert.equal(mobile.mainLeft, 0, '390 主内容不被遮挡');
      assert.ok(mobile.mainTop >= mobile.headerBottom - 1, '390 主内容在 Header 之下');
      assert.ok(mobile.hamburgerWidth > 0, '390 汉堡按钮可见');
      assert.ok(
        mobile.scrollWidth <= mobile.innerWidth,
        `390 无横向溢出（${mobile.scrollWidth} ≤ ${mobile.innerWidth}）`,
      );
    },
  );

  test(
    'AC-3: 桌面展开 220 / 平板折叠 64 / 移动隐藏，主内容同步让位',
    { timeout: 120_000 },
    async () => {
      const cases = [
        { name: '1440 展开', viewport: VIEWPORTS.desktop1440, aside: 220, mainLeft: 220 },
        { name: '1024 折叠', viewport: VIEWPORTS.laptop1024, aside: 64, mainLeft: 64 },
        { name: '768 折叠', viewport: VIEWPORTS.tablet768, aside: 64, mainLeft: 64 },
        { name: '390 隐藏', viewport: VIEWPORTS.mobile390, aside: 0, mainLeft: 0 },
      ];
      for (const c of cases) {
        await openShellPage(session, BASE_URL, '/', c.viewport);
        const got = await session.evaluate(`(() => {
        const aside = document.querySelector('aside');
        const main = document.querySelector('main#main');
        return {
          asideWidth: aside ? Math.round(aside.getBoundingClientRect().width) : 0,
          mainLeft: Math.round(main.getBoundingClientRect().left),
        };
      })()`);
        assert.equal(got.asideWidth, c.aside, `${c.name}：侧栏宽度`);
        assert.equal(got.mainLeft, c.mainLeft, `${c.name}：主内容左缘`);
      }
    },
  );

  test(
    'AC-5: 选中/悬停/焦点三态可见，Tab 可达导航且焦点环 #93C5FD',
    { timeout: 90_000 },
    async () => {
      await openShellPage(session, BASE_URL, '/', VIEWPORTS.desktop1440);

      // 选中态：aria-current + 蓝底 #2563EB + 白字
      await waitFor(
        () =>
          session.evaluate(
            `document.querySelector('nav[aria-label="主导航"] a[aria-current="page"]') !== null`,
          ),
        { label: '选中态导航项出现' },
      );
      const selected = await session.evaluate(`(() => {
      const link = document.querySelector('nav[aria-label="主导航"] a[aria-current="page"]');
      if (!link) return null;
      const style = getComputedStyle(link);
      return { href: link.getAttribute('href'), bg: style.backgroundColor, color: style.color };
    })()`);
      assert.ok(selected, '当前路由应有 aria-current="page" 导航项');
      assert.equal(selected.href, '/', '选中项应指向当前路由');
      assert.equal(selected.bg, 'rgb(37, 99, 235)', '选中态蓝底 #2563EB');
      assert.equal(selected.color, 'rgb(255, 255, 255)', '选中态白字');

      // 悬停态：非选中项 hover 背景 #1e293b（CDP 真实鼠标移动）
      const target = await session.evaluate(`(() => {
      const link = [...document.querySelectorAll('nav[aria-label="主导航"] a')]
        .find((a) => !a.hasAttribute('aria-current'));
      const r = link.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2, label: link.textContent };
    })()`);
      await session.send('Input.dispatchMouseEvent', {
        type: 'mouseMoved',
        x: target.x,
        y: target.y,
      });
      await waitFor(
        () =>
          session.evaluate(`(() => {
          const link = [...document.querySelectorAll('nav[aria-label="主导航"] a')]
            .find((a) => !a.hasAttribute('aria-current'));
          return getComputedStyle(link).backgroundColor === 'rgb(30, 41, 59)';
        })()`),
        { label: `hover 态背景 #1e293b（${target.label}）` },
      );

      // 焦点态：真实 Tab 键走到导航链接，焦点环 2px #93C5FD
      await session.evaluate(`document.activeElement && document.activeElement.blur(); true`);
      let focus = null;
      for (let i = 0; i < 15; i += 1) {
        const keyParams = {
          key: 'Tab',
          code: 'Tab',
          windowsVirtualKeyCode: 9,
          nativeVirtualKeyCode: 9,
        };
        await session.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', ...keyParams });
        await session.send('Input.dispatchKeyEvent', { type: 'keyUp', ...keyParams });
        focus = await session.evaluate(`(() => {
        const el = document.activeElement;
        if (!el || !el.closest('nav[aria-label="主导航"]')) return { inNav: false };
        const style = getComputedStyle(el);
        return {
          inNav: true,
          href: el.getAttribute('href'),
          outlineColor: style.outlineColor,
          outlineStyle: style.outlineStyle,
          outlineWidth: style.outlineWidth,
        };
      })()`);
        if (focus.inNav) break;
      }
      assert.ok(focus && focus.inNav, 'Tab 应能到达主导航链接');
      assert.equal(focus.outlineStyle, 'solid', '焦点环实线');
      assert.equal(focus.outlineWidth, '2px', '焦点环 2px');
      assert.equal(focus.outlineColor, 'rgb(147, 197, 253)', '深色面焦点环 #93C5FD');
    },
  );

  test('AC-6: 桌面折叠/展开可用且持久化，390 Drawer 导航可用', { timeout: 120_000 }, async () => {
    // 桌面折叠
    await openShellPage(session, BASE_URL, '/', VIEWPORTS.desktop1440);
    const initial = await session.evaluate(
      `Math.round(document.querySelector('aside').getBoundingClientRect().width)`,
    );
    assert.equal(initial, 220, '初始展开 220px');
    await session.evaluate(`document.querySelector('button[aria-label="折叠侧栏"]').click(); true`);
    await waitFor(
      () =>
        session.evaluate(
          `Math.round(document.querySelector('aside').getBoundingClientRect().width) === 64`,
        ),
      { label: '折叠到 64px' },
    );
    // 刷新后仍折叠（localStorage 持久化）
    await reloadShell(session);
    await waitFor(
      () =>
        session.evaluate(
          `document.querySelector('aside') !== null` +
            ` && Math.round(document.querySelector('aside').getBoundingClientRect().width) === 64`,
        ),
      { label: '刷新后仍为 64px' },
    );
    await waitFor(
      () => session.evaluate(`document.querySelector('button[aria-label="展开侧栏"]') !== null`),
      { label: '展开按钮出现' },
    );
    await session.evaluate(`document.querySelector('button[aria-label="展开侧栏"]').click(); true`);
    await waitFor(
      () =>
        session.evaluate(
          `Math.round(document.querySelector('aside').getBoundingClientRect().width) === 220`,
        ),
      { label: '展开回 220px' },
    );

    // 移动端 Drawer
    await openShellPage(session, BASE_URL, '/', VIEWPORTS.mobile390);
    await session.evaluate(`document.querySelector('button[aria-label="打开导航"]').click(); true`);
    await waitFor(
      () =>
        session.evaluate(
          `document.querySelector('button[aria-label="打开导航"]').getAttribute('aria-expanded') === 'true'`,
        ),
      { label: '汉堡 aria-expanded=true' },
    );
    await waitFor(() => session.evaluate(`document.querySelector('.ant-drawer-open') !== null`), {
      label: 'Drawer 打开',
    });
    // 等开场动画结束后面板稳定为 220px（antd v6 面板容器是 .ant-drawer-content-wrapper；
    // .ant-drawer 根是全屏层，不能用来量宽）
    await waitFor(
      () =>
        session.evaluate(`(() => {
        const panel = document.querySelector('.ant-drawer-content-wrapper');
        return panel ? Math.round(panel.getBoundingClientRect().width) === 220 : false;
      })()`),
      { label: 'Drawer 面板稳定为 220px' },
    );
    // 抽屉内点击导航 → 跳转且抽屉关闭
    await session.evaluate(`(() => {
      const link = [...document.querySelectorAll('.ant-drawer a')].find((a) =>
        a.textContent.includes('用户管理'),
      );
      if (!link) throw new Error('抽屉内未找到「用户管理」导航项');
      link.click();
      return true;
    })()`);
    await waitFor(() => session.evaluate(`location.pathname === '/users'`), {
      label: '抽屉导航跳转 /users',
    });
    await waitFor(() => session.evaluate(`document.querySelector('.ant-drawer-open') === null`), {
      label: 'Drawer 关闭',
    });
  });

  test(
    'AC-8: 四视口计算样式实测（1440/1024/768/390，附真实数值）',
    { timeout: 150_000 },
    async (t) => {
      const expectations = {
        desktop1440: { aside: 220, mainLeft: 220, hamburger: false },
        laptop1024: { aside: 64, mainLeft: 64, hamburger: false },
        tablet768: { aside: 64, mainLeft: 64, hamburger: false },
        mobile390: { aside: 0, mainLeft: 0, hamburger: true },
      };
      for (const [name, viewport] of Object.entries(VIEWPORTS)) {
        await openShellPage(session, BASE_URL, '/', viewport);
        const metrics = await session.evaluate(`(() => {
        const header = document.querySelector('header');
        const main = document.querySelector('main#main');
        const aside = document.querySelector('aside');
        const hamburger = document.querySelector('button[aria-label="打开导航"]');
        const selected = document.querySelector('nav[aria-label="主导航"] a[aria-current="page"]');
        const h = header.getBoundingClientRect();
        const m = main.getBoundingClientRect();
        return {
          innerWidth: window.innerWidth,
          scrollWidth: document.documentElement.scrollWidth,
          headerHeight: Math.round(h.height),
          headerPosition: getComputedStyle(header).position,
          headerShadow: getComputedStyle(header).boxShadow,
          mainLeft: Math.round(m.left),
          asideWidth: aside ? Math.round(aside.getBoundingClientRect().width) : 0,
          hamburgerShown: Boolean(hamburger) && hamburger.getBoundingClientRect().width > 0,
          selectedBg: selected ? getComputedStyle(selected).backgroundColor : null,
        };
      })()`);
        const exp = expectations[name];
        t.diagnostic(`${name}: ${JSON.stringify(metrics)}`);
        assert.equal(metrics.headerHeight, 64, `${name} Header 计算高度 64`);
        assert.equal(metrics.headerPosition, 'sticky', `${name} Header sticky`);
        assert.equal(metrics.headerShadow, 'none', `${name} Header 无阴影`);
        assert.equal(
          metrics.scrollWidth,
          metrics.innerWidth,
          `${name} 无横向溢出（scrollWidth ${metrics.scrollWidth} == innerWidth ${metrics.innerWidth}）`,
        );
        assert.equal(metrics.asideWidth, exp.aside, `${name} 侧栏计算宽度`);
        assert.equal(metrics.mainLeft, exp.mainLeft, `${name} 主内容左缘`);
        assert.equal(metrics.hamburgerShown, exp.hamburger, `${name} 汉堡按钮可见性`);
        if (name === 'desktop1440') {
          assert.equal(metrics.selectedBg, 'rgb(37, 99, 235)', '选中态计算背景 #2563EB');
        }
      }
    },
  );
});
