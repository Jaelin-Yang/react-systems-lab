/**
 * BETE-31 T21（AC-1）：路由级分包与首屏 chunk 断言。
 * 运行：npm test（node --test，Node 内置测试运行器，零新增依赖）。
 *
 * AC-1 拆解：
 *  ① 路由切换加载状态 —— 静态：7 条路由全部经 lazyPage（React.lazy + Suspense + RouteFallback），
 *     RouteFallback 渲染可访问的局部 Spin（浏览器侧行为由 shell-acceptance 五页实测兜底）；
 *  ② 生产构建可观察到路由级分包 —— 动态：vite build 到临时目录（同 shell-acceptance AC-7 手法，
 *     避免与并行套件写根 dist 冲突），断言 7 个页面 chunk 存在、首屏 index.html 只引用
 *     entry/runtime/css、entry 无页面与 echarts 的静态 import、echarts chunk 存在但不进首屏。
 *
 * 数据出处：构建产物 dist/assets 清单（裁定 2 零依赖口径），体积表由
 * scripts/chunk-report.mjs 产出并录入 docs/performance-report.md。
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

function readSrc(rel) {
  return readFileSync(join(root, rel), 'utf8');
}

/** 首屏页面 chunk 的模块名（与 src 路由 import 一一对应） */
const PAGE_MODULES = [
  'DashboardPage',
  'UsersPage',
  'ProductsPage',
  'PlaygroundPage',
  'SettingsPage',
  'NotFoundPage',
  'App', // /tokens 路由
];

/** echarts 产物 chunk（BETE-28 拆分，须保持动态加载不回退） */
const ECHARTS_MODULES = ['charts', 'core', 'renderers', 'graphic', 'parseGeoJson'];

test('T21 AC-1①: 7 条路由全部经 lazyPage（lazy + Suspense + RouteFallback 可访问 Spin）', () => {
  const router = readSrc('src/app/router/index.tsx');
  const routeImports = router.match(/lazyPage\(\(\) => import\(/g) ?? [];
  assert.equal(
    routeImports.length,
    7,
    `期望 7 条 lazy 路由，实际 ${routeImports.length} 条（不得出现非懒路由页面）`,
  );

  // lazyPage 必须包裹 Suspense，且 fallback 为 RouteFallback（加载态入口）
  assert.match(router, /const Page = lazy\(loader\);/);
  assert.match(router, /<Suspense fallback=\{<RouteFallback \/>\}>/);

  // RouteFallback：局部 Spin + 语义化可访问性（非整页遮罩）
  const fallback = readSrc('src/app/router/RouteFallback.tsx');
  assert.match(fallback, /<Spin \/>/);
  assert.match(fallback, /role="status"/);
  assert.match(fallback, /aria-label="页面加载中"/);
});

test('T21 AC-1②: 生产构建 7 个页面 chunk；首屏不含页面代码与 echarts', { timeout: 180_000 }, () => {
  const tmp = mkdtempSync(join(tmpdir(), 'rsl-t21-build-'));
  try {
    execFileSync('npx', ['vite', 'build', '--outDir', join(tmp, 'dist'), '--emptyOutDir'], {
      cwd: root,
      stdio: 'pipe',
      encoding: 'utf8',
    });

    const distDir = join(tmp, 'dist');
    const assetsDir = join(distDir, 'assets');
    const names = readdirSync(assetsDir);

    // ① 路由级分包：7 个页面 chunk 全部产出
    for (const mod of PAGE_MODULES) {
      const hits = names.filter((n) => n.startsWith(`${mod}-`) && n.endsWith('.js'));
      assert.equal(hits.length, 1, `期望恰好 1 个 ${mod} chunk，实际: ${hits.join(', ') || '无'}`);
    }

    // ② echarts 独立 chunk 存在（动态加载，不回退进首屏）
    for (const mod of ECHARTS_MODULES) {
      const hits = names.filter((n) => n.startsWith(`${mod}-`) && n.endsWith('.js'));
      assert.ok(hits.length >= 1, `期望 echarts ${mod} chunk 存在，实际无`);
    }

    // ③ 首屏 = index.html 静态引用；只允许 entry + runtime preload + css
    const html = readFileSync(join(distDir, 'index.html'), 'utf8');
    const refs = [...html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)].map((m) =>
      m[1].replace('/assets/', ''),
    );
    assert.ok(refs.length > 0, 'index.html 应引用至少 1 个 asset');
    for (const ref of refs) {
      assert.ok(
        /^index-[^/]+\.js$|^rolldown-runtime-[^/]+\.js$|^index-[^/]+\.css$/.test(ref),
        `首屏出现预期外引用: ${ref}（页面/echarts 代码不得进首屏）`,
      );
    }
    const entryName = refs.find((n) => /^index-[^/]+\.js$/.test(n));
    assert.ok(entryName, 'index.html 应引用 entry JS（index-*.js）');

    // ④ 首屏排除页面代码与 echarts：index.html 与 entry 的静态 import 均不得指向它们
    for (const mod of [...PAGE_MODULES, ...ECHARTS_MODULES]) {
      const re = new RegExp(`${mod}-[A-Za-z0-9_-]+\\.(js|css)`);
      assert.ok(!re.test(html), `index.html 泄漏 ${mod} chunk: ${refOf(html, mod)}`);
    }
    const entry = readFileSync(join(assetsDir, entryName), 'utf8');
    const staticImports = [...entry.matchAll(/from"\.\/([^"]+)"/g)].map((m) => m[1]);
    for (const imp of staticImports) {
      assert.ok(
        /^rolldown-runtime-[A-Za-z0-9_-]+\.js$/.test(imp),
        `entry 存在非 runtime 的静态 import: ${imp}（页面/echarts 必须动态加载）`,
      );
      assert.ok(
        ![...PAGE_MODULES, ...ECHARTS_MODULES].some((m) => imp.startsWith(`${m}-`)),
        `entry 静态引入了应动态加载的 chunk: ${imp}`,
      );
    }

    // 诊断输出（真实数据，供性能报告引用）
    const firstScreenRaw = refs.reduce(
      (sum, n) => sum + readFileSync(join(assetsDir, n)).byteLength,
      0,
    );
    // .mjs 测试无 eslint host globals，按仓库惯例走 globalThis
    globalThis.console.log(
      `[T21] 首屏引用: ${refs.join(', ')}；合计 ${(firstScreenRaw / 1024).toFixed(2)} kB；` +
        `entry 静态 import: ${staticImports.join(', ') || '无'}`,
    );
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

function refOf(html, mod) {
  return (html.match(new RegExp(`[^"]*${mod}-[^"]+`)) || [''])[0];
}
