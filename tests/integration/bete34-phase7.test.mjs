/**
 * BETE-34 Phase 7（T30–T33）AC 白盒断言 —— 随四阶段提交逐步扩展（只增不破）。
 * T30（AC-1）：CI workflow 触发与步骤构成、无 Secrets、Node/npm 版本三处同源。
 * T31（AC-2）：GitHub Pages 部署 —— 子路径 base/404 fallback/路由 basename/MSW 演示口径 3a。
 * T32（AC-3）：README 全项（Demo/截图/架构概览/文档链接）、过期内容清零、核心文档就位。
 * T33（AC-4）：LICENSE（MIT）与 README 一致、版本 v0.4.0 同源、发布检查清单就位。
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, writeFileSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import process from 'node:process';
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

test('AC-2/T31: vite base 默认 /、VITE_BASE 可注入；404 fallback 与 ANALYZE 门控（行为面）', async () => {
  // BETE-35 项 5：改用 vite loadConfigFromFile 加载真实配置断言行为，
  // 不锁源码书写（原 base/ANALYZE/copyFileSync 字符串断言重构即红）。
  const { loadConfigFromFile } = await import('vite');
  const configFile = path.join(root, 'vite.config.ts');
  const load = async () => {
    const result = await loadConfigFromFile({ command: 'build', mode: 'production' }, configFile);
    assert.ok(result, 'vite.config.ts 应可加载');
    return result.config;
  };

  // base 行为：默认根路径；注入 VITE_BASE 后跟随（与 deploy.yml 注入同源）
  const hadBase = 'VITE_BASE' in process.env;
  const prevBase = process.env.VITE_BASE;
  delete process.env.VITE_BASE;
  let cfg;
  try {
    cfg = await load();
    assert.equal(cfg.base, '/', '未注入时 base 默认根路径');
    process.env.VITE_BASE = '/react-systems-lab/';
    const injected = await load();
    assert.equal(injected.base, '/react-systems-lab/', 'VITE_BASE 注入生效');
  } finally {
    if (hadBase) process.env.VITE_BASE = prevBase;
    else delete process.env.VITE_BASE;
  }

  // SPA fallback 插件面：build 期注册，且带 configResolved/closeBundle 钩子；
  // 用临时目录实测 closeBundle 复制 404.html —— CI 首跑 ENOENT 回归锁
  // （code-splitting 测试用 --outDir /tmp/…，复制目标必须随实际 outDir 解析）
  const plugin = cfg.plugins.find((p) => p && p.name === 'spa-404-fallback');
  assert.ok(plugin, 'SPA fallback 插件（GitHub Pages 无服务器重写）');
  assert.equal(plugin.apply, 'build', '仅构建期生效');
  const dist = mkdtempSync(path.join(tmpdir(), 'bete35-404-'));
  try {
    writeFileSync(path.join(dist, 'index.html'), '<!doctype html><html></html>');
    plugin.configResolved({ root: '/', build: { outDir: dist } });
    plugin.closeBundle();
    assert.ok(
      existsSync(path.join(dist, '404.html')),
      'closeBundle 应把本次构建 outDir 下的 index.html 复制为 404.html',
    );
  } finally {
    rmSync(dist, { recursive: true, force: true });
  }

  // T24 约束（performance-report.test.mjs 同源）：默认构建零副作用，
  // 仅 ANALYZE=1 注册 visualizer（行为面，不锁三元书写）
  const hadAnalyze = 'ANALYZE' in process.env;
  const prevAnalyze = process.env.ANALYZE;
  delete process.env.ANALYZE;
  try {
    const plain = await load();
    assert.ok(
      !plain.plugins.some((p) => p && p.name === 'visualizer'),
      '默认构建零副作用（不注册 visualizer）',
    );
    process.env.ANALYZE = '1';
    const analyzed = await load();
    assert.ok(
      analyzed.plugins.some((p) => p && p.name === 'visualizer'),
      'ANALYZE=1 应注册 visualizer',
    );
  } finally {
    if (hadAnalyze) process.env.ANALYZE = prevAnalyze;
    else delete process.env.ANALYZE;
  }
});

test('AC-2/T31: 路由 basename 取自 BASE_URL（子路径部署路由归位）', () => {
  const router = read('src/app/router/index.tsx');
  assert.ok(router.includes('import.meta.env.BASE_URL'), 'basename 应取自 BASE_URL');
  assert.ok(router.includes('basename'), 'createBrowserRouter 须传 basename');
  // 尾斜杠归一存在即可，不锁具体正则写法（BETE-35 项 5 抗脆化）
  assert.ok(router.includes('.replace('), 'basename 应做尾斜杠归一');
});

test('AC-2/T31: 生产 MSW 演示口径 3a — 三处早退条件一致，worker/探测随部署前缀', () => {
  // BETE-35 项 5：从各文件抽取早退条件再互相对齐（语义锚点），
  // 不锁整行原文——重排/换行/注释挪动不致误红。
  const files = {
    'src/mocks/start.ts': read('src/mocks/start.ts'),
    'src/app/providers/initMsw.ts': read('src/app/providers/initMsw.ts'),
    'src/api/mswGate.ts': read('src/api/mswGate.ts'),
  };
  const extract = (src, name) => {
    const m = src.match(/if\s*\(\s*!((?:[^()])+)\s*\)\s*(?:return\b|releaseGate\(\))/);
    assert.ok(m, `${name} 应含「非 dev 且未显式开启」早退分支`);
    return m[1].replace(/\s+/g, ' ').trim();
  };
  const conds = Object.entries(files).map(([name, src]) => [name, extract(src, name)]);
  const [, first] = conds[0];
  for (const [name, cond] of conds) {
    assert.equal(cond, first, `${name} 早退条件须与其他两处一致（裁定 3a）`);
  }
  assert.match(first, /import\.meta\.env\?\.DEV/, '早退须以 DEV 为门');
  assert.match(first, /VITE_ENABLE_MSW\s*!==\s*'true'/, '未显式开启的生产须早退（裁定 3a）');

  const start = files['src/mocks/start.ts'];
  assert.ok(
    start.includes("import.meta.env?.VITE_ENABLE_MSW === 'false'"),
    '显式 false 在任何环境一律关闭（既有分支保留）',
  );
  assert.ok(start.includes('mockServiceWorker.js'), 'worker 文件名');
  assert.ok(
    start.includes('serviceWorker') && start.includes('BASE_URL'),
    'worker URL 随 BASE_URL（子路径 SW scope）',
  );
  assert.ok(start.includes('VITE_API_BASE_URL'), '探测请求随 VITE_API_BASE_URL 对齐子路径');
});

test('AC-3/T32: README 含 L1 全项 — Demo 链接、五页截图、架构概览、核心文档链接', () => {
  const readme = read('README.md');
  // 章节全项（AC-3 清单）
  for (const heading of [
    '## 项目定位',
    '## 在线 Demo',
    '## 技术栈',
    '## 本地运行',
    '## 项目结构',
    '## 架构概览',
    '## Roadmap',
    '## 贡献',
    '## License',
  ]) {
    assert.ok(readme.includes(heading), `README 缺少章节：${heading}`);
  }
  // 在线 Demo（裁定 2a 子路径 URL）
  assert.ok(
    readme.includes('https://jaelin-yang.github.io/react-systems-lab/'),
    'README 应含在线 Demo 链接',
  );
  // 截图：README 引用 + 文件真实存在且为非空 PNG
  for (const shot of ['dashboard', 'users', 'products', 'playground', 'settings']) {
    assert.ok(readme.includes(`docs/screenshots/${shot}.png`), `README 应引用截图 ${shot}.png`);
    const buf = readFileSync(path.join(root, 'docs', 'screenshots', `${shot}.png`));
    assert.ok(buf.length > 10_000, `${shot}.png 不应为空文件`);
    assert.equal(buf.readUInt32BE(0), 0x89504e47, `${shot}.png 应有 PNG 文件头`);
  }
  // 架构概览 + 文档链接
  assert.ok(readme.includes('docs/architecture.md'), 'README 应链接 architecture.md');
  assert.ok(readme.includes('docs/testing.md'), 'README 应链接 testing.md');
});

test('AC-3/T32: README 数字与口径无过期内容（基线实测、生产 MSW 口径与裁定 3a 一致）', () => {
  const readme = read('README.md');
  // BETE-35 项 5：只锁「基线标注」这一处过期内容，README 其他位置出现 246 不误红
  assert.ok(!/当前基线\s*246/.test(readme), '过期测试基线 246 应已修正');
  const match = readme.match(/当前基线 (\d+) 项/);
  assert.ok(match, 'README 应标注实测测试基线');
  assert.ok(Number(match[1]) >= 289, `基线标注（${match?.[1]}）不应低于当前实测 289`);
  // Mock 生产口径（裁定 3a）：旧说法「生产构建不含启动分支」已废止
  assert.ok(!readme.includes('生产构建不含启动分支'), '过期的生产 Mock 口径应已更新');
  assert.ok(readme.includes('VITE_ENABLE_MSW=true'), 'README 应说明生产演示开关');
  assert.ok(readme.includes('VITE_BASE'), 'README 应说明构建 base 子路径变量');
});

test('AC-3/T32: docs/architecture.md 与 docs/testing.md 就位，docs 索引无过期占位', () => {
  const arch = read('docs/architecture.md');
  const testing = read('docs/testing.md');
  assert.ok(arch.split('\n').length > 40, 'architecture.md 应有实质内容');
  assert.ok(testing.split('\n').length > 40, 'testing.md 应有实质内容');
  assert.ok(arch.includes('TanStack Query') && arch.includes('Zustand'), '架构文档应覆盖状态分工');
  assert.ok(arch.includes('mswReady'), '架构文档应覆盖启动门闩链路');
  assert.ok(testing.includes('node:test'), '测试文档应说明测试栈');
  assert.ok(testing.includes('check.sh'), '测试文档应说明统一门禁');
  assert.ok(testing.includes('QA_CHROME_PATH'), '测试文档应说明浏览器路径覆盖');
  // docs 索引（docs/README.md）收录新文档且无「将随任务推进补充」过期占位
  const index = read('docs/README.md');
  assert.ok(
    index.includes('architecture.md') && index.includes('testing.md'),
    'docs 索引应收录新文档',
  );
  assert.ok(!index.includes('将随任务推进补充'), 'docs 索引过期占位应已更新');
  // 截图采集脚本入库（零依赖、可复现）
  const capture = read('scripts/capture-screenshots.mjs');
  assert.ok(capture.includes('captureScreenshot'), '截图采集应复用 CDP harness');
});

test('AC-4/T33: LICENSE 为 MIT 且 README License 段一致（裁定 5a）', () => {
  const license = read('LICENSE');
  const readme = read('README.md');
  assert.match(license, /^MIT License/, 'LICENSE 应为 MIT');
  assert.match(license, /Copyright \(c\) 2026 Jaelin-Yang/, '版权归项目所有者');
  assert.ok(
    readme.includes('[MIT](./LICENSE)') && readme.includes('© 2026 Jaelin-Yang'),
    'README License 段应链接 LICENSE 且署名一致',
  );
  assert.ok(!readme.includes('暂未设置'), 'README 不应再有「License 暂未设置」过期口径');
});

test('AC-4/T33: 版本 v0.4.0 三处以上同源，全仓无 v0.0.1 残留（裁定 6a）', () => {
  const pkg = JSON.parse(read('package.json'));
  assert.equal(pkg.version, '0.4.0', 'package.json version 应为 0.4.0');
  const lock = JSON.parse(read('package-lock.json'));
  assert.equal(lock.version, '0.4.0', 'package-lock 顶层 version 应同源');
  assert.equal(lock.packages[''].version, '0.4.0', 'package-lock 根包 version 应同源');
  // UI 与文档（ui-design-spec 约定：版本号与 package.json 一致）
  for (const [name, src] of Object.entries({
    'src/app/layouts/Sidebar.tsx': read('src/app/layouts/Sidebar.tsx'),
    'src/app/layouts/Header.tsx': read('src/app/layouts/Header.tsx'),
    'docs/ui-design-spec.md': read('docs/ui-design-spec.md'),
    'docs/ui-page-wireframes.md': read('docs/ui-page-wireframes.md'),
    'src/mocks/data/health.ts': read('src/mocks/data/health.ts'),
  })) {
    assert.ok(src.includes('0.4.0') || src.includes('v0.4.0'), `${name} 应同步版本 0.4.0`);
  }
  // 全仓 v0.0.1 残留清零（tracked 源码/文档）
  const files = [
    'src/app/layouts/Sidebar.tsx',
    'src/app/layouts/Header.tsx',
    'docs/ui-design-spec.md',
    'docs/ui-page-wireframes.md',
    'src/mocks/data/health.ts',
    'README.md',
  ];
  for (const f of files) {
    assert.ok(!read(f).includes('0.0.1'), `${f} 不应残留 0.0.1`);
  }
});

test('AC-4/T33: 发布检查清单就位（密钥/本地文件/漏洞检查含真实输出记录）', () => {
  const checklist = read('docs/specs/BETE-34-phase7-ci-deploy-release/release-checklist.md');
  assert.ok(checklist.split('\n').length > 40, '检查清单应有实质记录');
  assert.ok(checklist.includes('found 0 vulnerabilities'), '应记录 npm audit --omit=dev 真实输出');
  assert.ok(checklist.includes('npm audit'), '应记录漏洞检查命令');
  assert.ok(checklist.includes('.env.example'), '应记录本地文件检查结论');
  assert.ok(checklist.includes('MIT'), '应记录 LICENSE 结论');
  assert.ok(checklist.includes('v0.4.0'), '应记录版本标记结论');
  assert.ok(checklist.includes('回写项'), 'CI/tag/Demo 等回写项应显式标注');
});
