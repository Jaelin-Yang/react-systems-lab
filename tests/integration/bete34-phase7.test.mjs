/**
 * BETE-34 Phase 7（T30–T33）AC 白盒断言 —— 随四阶段提交逐步扩展（只增不破）。
 * T30（AC-1）：CI workflow 触发与步骤构成、无 Secrets、Node/npm 版本三处同源。
 * T31（AC-2）：GitHub Pages 部署 —— 子路径 base/404 fallback/路由 basename/MSW 演示口径 3a。
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

function read(rel) {
  return readFileSync(path.join(root, rel), 'utf8');
}

test('AC-1/T30: ci.yml 由 pull_request 触发，L1 五步 + prettier + !important 独立步骤', () => {
  const ci = read('.github/workflows/ci.yml');
  assert.match(ci, /on:\s*\n\s*pull_request:/, '触发必须是 pull_request');
  // L1 五步（裁定 1a：各自独立 run: 步骤，失败可按步骤归因）
  for (const step of ['npm ci', 'npm run lint', 'npm run typecheck', 'npm test', 'npm run build']) {
    assert.ok(ci.includes(step), `CI 缺少步骤：${step}`);
  }
  assert.ok(ci.includes('prettier --check'), 'prettier 检查步骤缺失');
  assert.ok(ci.includes('!important'), '!important 禁用检查步骤缺失');
  // 浏览器套件随 npm test 执行（裁定 1a：不拆 job、不加测试过滤）
  assert.ok(
    !ci.includes('--test-name-pattern') && !ci.includes('--test-skip'),
    '不得过滤/跳过浏览器套件（裁定 1a 随 npm test 全量执行）',
  );
});

test('AC-1/T30: workflow 不引用任何 Secrets', () => {
  const ci = read('.github/workflows/ci.yml');
  assert.ok(!/secrets\./.test(ci), 'workflow 不得出现 secrets.* 引用');
  assert.ok(!/GITHUB_TOKEN/.test(ci), 'workflow 不得手工引用 GITHUB_TOKEN');
  assert.match(ci, /permissions:\s*\n\s*contents: read/, '应显式最小权限 contents: read');
});

test('AC-1/T30: Node/npm 版本三处同源（.nvmrc == engines == workflow node-version-file）', () => {
  const nvmrc = read('.nvmrc').trim();
  const pkg = JSON.parse(read('package.json'));
  const ci = read('.github/workflows/ci.yml');
  assert.match(nvmrc, /^\d+\.\d+\.\d+$/, '.nvmrc 应钉死完整版本');
  assert.equal(pkg.engines?.node, nvmrc, 'package.json engines.node 应与 .nvmrc 一致');
  assert.match(
    String(pkg.engines?.npm),
    /^\d+\.\d+\.\d+$/,
    'engines.npm 应钉死完整 npm 版本（包管理器版本明确）',
  );
  assert.equal(
    pkg.packageManager,
    `npm@${pkg.engines.npm}`,
    'packageManager 应与 engines.npm 一致',
  );
  assert.match(
    ci,
    /node-version-file:\s*\.nvmrc/,
    'workflow 应经 node-version-file 与 .nvmrc 同源',
  );
  assert.match(ci, /run: npm ci\b/, '包管理器固定 npm ci（lockfile 安装）');
});

test('AC-2/T31: deploy.yml 触发与权限 — push main + workflow_dispatch，最小权限无 Secrets', () => {
  const deploy = read('.github/workflows/deploy.yml');
  assert.match(deploy, /push:\s*\n\s*branches:\s*\[main\]/, 'push main 触发');
  assert.ok(deploy.includes('workflow_dispatch'), '须支持手动触发');
  assert.match(deploy, /pages:\s*write/, '需要 pages: write');
  assert.match(deploy, /id-token:\s*write/, '需要 id-token: write（Pages OIDC）');
  assert.match(deploy, /contents:\s*read/, 'contents 最小只读');
  assert.ok(!/secrets\./.test(deploy), '不得引用 secrets.*');
  assert.ok(!/GITHUB_TOKEN/.test(deploy), '不得手工引用 GITHUB_TOKEN');
  assert.ok(deploy.includes('concurrency'), 'Pages 部署须有 concurrency 组防并发');
});

test('AC-2/T31: deploy.yml 子路径 + 生产 MSW 演示口径（裁定 2a/3a）+ artifact 链路', () => {
  const deploy = read('.github/workflows/deploy.yml');
  // 裁定 2a：子路径 /react-systems-lab/
  assert.ok(deploy.includes('VITE_BASE: /react-systems-lab/'), '注入 base 子路径');
  // 裁定 3a：生产构建显式开启 MSW，API 前缀含子路径使请求落在 SW scope 内
  assert.ok(deploy.includes("VITE_ENABLE_MSW: 'true'"), '生产 MSW 显式开启');
  assert.ok(deploy.includes('VITE_API_BASE_URL: /react-systems-lab'), 'API 前缀含子路径');
  // Pages artifact 链路
  assert.ok(deploy.includes('configure-pages'), 'configure-pages 步骤');
  assert.ok(deploy.includes('upload-pages-artifact'), 'upload-pages-artifact 步骤');
  assert.ok(deploy.includes('path: dist'), 'artifact 取 dist');
  assert.ok(deploy.includes('deploy-pages'), 'deploy-pages 步骤');
  // Node 同源（与 T30 一致）
  assert.ok(deploy.includes('node-version-file: .nvmrc'), 'Node 经 .nvmrc 同源');
  assert.ok(deploy.includes('run: npm ci'), 'npm ci 安装');
});

test('AC-2/T31: vite base 默认 /、VITE_BASE 可注入；404.html SPA fallback；ANALYZE 三元不受影响', () => {
  const vite = read('vite.config.ts');
  assert.match(
    vite,
    /base:\s*process\.env\.VITE_BASE\s*\?\?\s*'\/'/,
    'base 由 VITE_BASE 驱动、默认根路径',
  );
  assert.ok(vite.includes('spa-404-fallback'), 'SPA fallback 插件（GitHub Pages 无服务器重写）');
  assert.ok(
    vite.includes('copyFileSync(`${distDir}index.html`, `${distDir}404.html`)'),
    '构建时 index.html 复制为 404.html',
  );
  // T24 约束（performance-report.test.mjs 同源）：ANALYZE 三元结构保持
  assert.match(
    vite,
    /process\.env\.ANALYZE\s*\?\s*\[([\s\S]*?)\]\s*:\s*\[\]/,
    'ANALYZE 可选插件三元结构不得破坏',
  );
});

test('AC-2/T31: 路由 basename 取自 BASE_URL（子路径部署路由归位）', () => {
  const router = read('src/app/router/index.tsx');
  assert.ok(router.includes('import.meta.env.BASE_URL'), 'basename 应取自 BASE_URL');
  assert.ok(router.includes('basename'), 'createBrowserRouter 须传 basename');
  assert.match(router, /\.replace\(\/\\\/\$/, 'basename 应去尾斜杠');
});

test('AC-2/T31: 生产 MSW 演示口径 3a — 三处早退条件一致，worker/探测随部署前缀', () => {
  const cond = "import.meta.env?.DEV && import.meta.env?.VITE_ENABLE_MSW !== 'true'";
  const files = {
    'src/mocks/start.ts': read('src/mocks/start.ts'),
    'src/app/providers/initMsw.ts': read('src/app/providers/initMsw.ts'),
    'src/api/mswGate.ts': read('src/api/mswGate.ts'),
  };
  for (const [name, src] of Object.entries(files)) {
    assert.ok(src.includes(cond), `${name} 早退条件须与裁定 3a 一致`);
  }
  const start = files['src/mocks/start.ts'];
  assert.ok(
    start.includes("import.meta.env?.VITE_ENABLE_MSW === 'false'"),
    '显式 false 在任何环境一律关闭（既有分支保留）',
  );
  assert.ok(
    start.includes('serviceWorker: { url: `${import.meta.env?.BASE_URL'),
    'worker URL 随 BASE_URL（子路径 SW scope）',
  );
  assert.ok(start.includes('apiBase'), '探测请求随 VITE_API_BASE_URL 对齐子路径');
});
