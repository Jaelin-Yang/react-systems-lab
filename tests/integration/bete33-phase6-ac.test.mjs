/**
 * BETE-33 Phase 6（T26–T29）qa 验收测试 — 按 issue AC 逐条对应。
 *
 *  - AC-1：coverage 脚本接线（c8）+ 选型判定书面记录（spec 裁定 1 区）；
 *    「脚本全量可运行」的真实输出由 qa 实跑 `npm run coverage` 附验收评论
 *    （嵌套全量运行会递归，本文件只断言接线与书面记录，不复跑套件）。
 *  - AC-2：spec T27 映射表 7 项完整、结论齐全、所列测试文件真实存在且含用例。
 *  - AC-3：本体由 dev 的 critical-flows-browser.test.mjs 两条 AC-3 用例覆盖
 *    （全量套件运行即验证）；此处只断言交付物在位。
 *  - AC-4：pre-commit 接线（husky + lint-staged + CONTRIBUTING 约定）+
 *    「错误代码被 eslint 拦下」机制实测（与钩子同一道检查，--stdin 喂代码，
 *    磁盘不落文件，不污染仓库与并行 `eslint .` 扫描）。
 *  - AC-5：check.sh 门禁接线；「全绿真实输出」由 qa 实跑附评论（嵌套运行会递归）。
 *  - AC-6：新增依赖恰好等于裁定白名单 c8 + husky + lint-staged，且无 Playwright。
 *
 * 只读仓库文件 + 起子进程跑 eslint，不 import 业务代码、不 mock 内部实现。
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const SPEC = join(root, 'docs', 'specs', 'BETE-33-phase6-tests-quality', 'spec.md');

function read(relPath) {
  return readFileSync(join(root, relPath), 'utf8');
}

function readJson(relPath) {
  return JSON.parse(read(relPath));
}

/** 在 tests/ 下按文件名递归查找（映射表里有 `pageStates.test.mjs` 这类不带路径的引用）。 */
function findTestFile(baseName) {
  const stack = [join(root, 'tests')];
  while (stack.length > 0) {
    const dir = stack.pop();
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = join(dir, entry.name);
      if (entry.isDirectory()) stack.push(full);
      else if (entry.name === baseName) return full;
    }
  }
  return null;
}

/** 映射表单元格里的测试引用：带路径直接解析，裸文件名在 tests/ 下查找。 */
function resolveTestRef(ref) {
  if (ref.includes('/')) {
    const full = join(root, ref);
    return existsSync(full) ? full : null;
  }
  return findTestFile(ref);
}

// ── AC-1 ──────────────────────────────────────────────────────────────

test('AC-1：coverage 脚本接线 — scripts.coverage 走 c8 包裹 npm test，c8 已安装', () => {
  const pkg = readJson('package.json');
  assert.ok(pkg.scripts?.coverage, 'package.json 缺 coverage 脚本');
  assert.match(pkg.scripts.coverage, /\bc8\b/, 'coverage 脚本必须基于 c8（白名单 coverage 工具）');
  assert.match(pkg.scripts.coverage, /npm test/, 'coverage 脚本必须包裹 npm test（全量套件）');
  assert.ok(pkg.devDependencies?.c8, 'devDependencies 缺 c8');
  assert.ok(
    existsSync(join(root, 'node_modules', '.bin', 'c8')),
    'c8 可执行文件缺失（先 npm ci / npm install）',
  );
});

test('AC-1：选型判定书面记录回写 spec — 裁定 1 区维持 node:test 不迁移 Vitest，L1 三条验收可勾选', () => {
  const spec = readFileSync(SPEC, 'utf8');
  assert.ok(spec.includes('裁定 1 书面记录'), 'spec 缺「裁定 1 书面记录」小节');
  assert.match(spec, /维持 node:test/, '书面记录须写明维持 node:test');
  assert.ok(spec.includes('不迁移 Vitest'), '书面记录须写明不迁移 Vitest 的结论');
  // L1 T26 三条验收逐条落在书面记录里
  for (const criterion of ['测试命令可运行', '不依赖真实网络', '测试数据与行为隔离']) {
    assert.ok(spec.includes(criterion), `L1 三条验收缺「${criterion}」`);
  }
});

// ── AC-2 ──────────────────────────────────────────────────────────────

test('AC-2：spec T27 映射表 7 项完整 — 结论齐全、所列测试文件真实存在且含用例', () => {
  const spec = readFileSync(SPEC, 'utf8');
  const section = spec.split('### T27')[1]?.split('###')[0] ?? '';
  assert.ok(section, 'spec 缺 T27 实施记录小节');

  const rows = section
    .split('\n')
    .filter((line) => /^\|\s*\d+\s*\|/.test(line))
    .map((line) =>
      line
        .split('|')
        .slice(1, -1)
        .map((cell) => cell.trim()),
    );
  assert.equal(rows.length, 7, `T27 映射表应恰好 7 行，实际 ${rows.length} 行`);

  // L1 优先 7 项逐条在位（按优先项列关键字核）
  const keywords = ['HTTP', 'Query Key', 'Zod', '表单', '列表', 'CRUD', 'Error Boundary'];
  const itemColumn = rows.map((cells) => cells[1]).join('\n');
  for (const keyword of keywords) {
    assert.ok(itemColumn.includes(keyword), `映射表缺 L1 优先项「${keyword}」`);
  }

  for (const [index, cells] of rows.entries()) {
    const item = cells[1];
    const fileCell = cells[2];
    const conclusion = cells[3];
    assert.ok(
      conclusion.includes('已覆盖') || conclusion.includes('补缺'),
      `第 ${index + 1} 项「${item}」缺「已覆盖/补缺」结论`,
    );
    const refs = [...fileCell.matchAll(/`([^`]+)`/g)]
      .map((match) => match[1])
      .filter((ref) => ref.includes('/') || ref.endsWith('.test.mjs'));
    assert.ok(refs.length > 0, `第 ${index + 1} 项「${item}」未列出测试文件`);
    for (const ref of refs) {
      const full = resolveTestRef(ref);
      assert.ok(full, `第 ${index + 1} 项「${item}」引用的测试文件不存在：${ref}`);
      const source = readFileSync(full, 'utf8');
      assert.match(
        source,
        /\btest\(|\bdescribe\(/,
        `第 ${index + 1} 项「${item}」引用的文件不含任何用例：${ref}`,
      );
    }
  }
});

// ── AC-3 ──────────────────────────────────────────────────────────────

test('AC-3：关键流程自动化交付物在位 — 串联用例 + 失败截图能力（用例本体随全量套件运行验证）', () => {
  const flows = read('tests/integration/critical-flows-browser.test.mjs');
  assert.ok(
    flows.includes('AC-3: L1 关键流程串联'),
    '缺 AC-3 六流程串联用例（critical-flows-browser.test.mjs）',
  );
  assert.ok(
    flows.includes('AC-3: 失败诊断物'),
    '缺 AC-3 失败截图诊断用例（critical-flows-browser.test.mjs）',
  );
  assert.match(flows, /captureScreenshot/, '串联用例应接失败截图诊断物（captureScreenshot）');
  const harness = read('tests/helpers/cdp-client.mjs');
  assert.match(harness, /export async function captureScreenshot/, 'cdp-client 缺截图能力导出');
  // Mock API 口径：不依赖真实后端（vite dev 端口 + MSW 拦截）
  assert.match(flows, /127\.0\.0\.1:5279/, '应使用本地 vite dev 端口（Mock API，非真实后端）');
});

// ── AC-4 ──────────────────────────────────────────────────────────────

test('AC-4：pre-commit 快检接线 — husky 钩子 + lint-staged staged 快检 + CONTRIBUTING 约定', () => {
  const hookPath = join(root, '.husky', 'pre-commit');
  assert.ok(existsSync(hookPath), '缺 .husky/pre-commit');
  // husky v9 由 .husky/_/pre-commit 运行器 source 本文件，仓库内无需 +x（100644 即可）
  assert.ok(statSync(hookPath).isFile(), '.husky/pre-commit 应为普通文件');
  const hook = readFileSync(hookPath, 'utf8');
  assert.match(hook, /lint-staged --no-stash/, '钩子须跑 lint-staged（裁定 4a staged 快检）');
  assert.match(hook, /npm run typecheck/, '钩子须跑 typecheck');

  const pkg = readJson('package.json');
  assert.match(
    pkg.scripts?.prepare ?? '',
    /^husky(\s*\|\|\s*true)?$/,
    'prepare 脚本须装钩且含 husky（husky 或 husky || true，npm install 自动装钩）',
  );
  const lintStaged = pkg['lint-staged'];
  assert.ok(lintStaged, 'package.json 缺 lint-staged 配置');
  const jsRule = Object.values(lintStaged).find((commands) =>
    JSON.stringify(commands).includes('eslint --fix'),
  );
  assert.ok(jsRule, 'lint-staged 须对 js/ts 类跑 eslint --fix');
  assert.ok(
    JSON.stringify(lintStaged).includes('prettier --write'),
    'lint-staged 须对文件跑 prettier --write',
  );

  const contributing = read('CONTRIBUTING.md');
  assert.ok(contributing.includes('提交钩子'), 'CONTRIBUTING 缺「提交钩子」约定段');
  assert.ok(contributing.includes('--no-verify'), 'CONTRIBUTING 缺 --no-verify 跳过规则');
  assert.ok(contributing.includes('check.sh'), '跳过规则须要求补跑 check.sh');
  assert.match(contributing, /<\s*10s/, 'CONTRIBUTING 须写明快检目标 <10s');
});

test('AC-4：错误代码无法通过提交检查 — 与钩子同款 eslint 检查实测拦截、好代码放行', () => {
  const eslintBin = join(root, 'node_modules', '.bin', 'eslint');
  assert.ok(existsSync(eslintBin), 'eslint 可执行缺失');
  // 用 --stdin 喂代码：磁盘上不落任何文件——既按仓库 eslint.config.js 解析
  // （stdin-filename 指到仓库内路径），也不会被并行跑的 `eslint .`（acceptance
  // 套件）扫到，更不污染 git 状态。检查逻辑与 pre-commit 的 lint-staged 同款。
  const runEslint = (filename, source) =>
    spawnSync(eslintBin, ['--stdin', '--stdin-filename', filename], {
      cwd: root,
      input: source,
      encoding: 'utf8',
    });

  const badRun = runEslint('tests/qa-t29-bad.mjs', 'export const broken = () => undefinedThing;\n');
  assert.notEqual(badRun.status, 0, '错误代码应被 eslint 拒绝（pre-commit 即拦）');
  assert.match(
    `${badRun.stdout ?? ''}${badRun.stderr ?? ''}`,
    /no-undef/,
    '拦截原因应为 no-undef（不可自动修复的真错误）',
  );

  const goodRun = runEslint('tests/qa-t29-good.mjs', 'export const ok = 1;\n');
  assert.equal(
    goodRun.status,
    0,
    `合法代码不应被拦：${goodRun.stdout ?? ''}${goodRun.stderr ?? ''}`,
  );
});

// ── AC-5 ──────────────────────────────────────────────────────────────

test('AC-5：check.sh 门禁接线 — lint/typecheck/test/build/prettier 五步 + ALL PASS 判定', () => {
  const script = read('scripts/check.sh');
  for (const step of ['lint', 'typecheck', 'test', 'build']) {
    assert.ok(script.includes(`run --silent ${step}`), `check.sh 缺 ${step} 步骤（AC-5 五步门禁）`);
  }
  assert.ok(
    script.includes('prettier --check'),
    'check.sh 缺 prettier --check 步骤（AC-5 五步门禁）',
  );
  assert.ok(script.includes('check.sh: ALL PASS'), 'check.sh 缺 ALL PASS 判定输出');
  assert.ok(script.includes('!important'), 'check.sh 缺 !important 禁用检查');
});

// ── AC-6 ──────────────────────────────────────────────────────────────

test('AC-6：新增依赖恰好等于裁定白名单 c8 + husky + lint-staged，且不引入 Playwright', () => {
  // 基线 = main @ 3a6e7d3（本批 PR 的起点，见 spec「依赖与风险」）
  const BASELINE_DEPS = [
    '@hookform/resolvers',
    '@tanstack/react-query',
    '@tanstack/react-virtual',
    'antd',
    'echarts',
    'react',
    'react-dom',
    'react-hook-form',
    'react-router',
    'zod',
    'zustand',
  ];
  const BASELINE_DEV_DEPS = [
    '@ant-design/cssinjs',
    '@eslint/js',
    '@types/node',
    '@types/react',
    '@types/react-dom',
    '@vitejs/plugin-react',
    'axios',
    'eslint',
    'eslint-config-prettier',
    'eslint-plugin-jsx-a11y',
    'eslint-plugin-react-hooks',
    'eslint-plugin-react-refresh',
    'globals',
    'less',
    'msw',
    'prettier',
    'rollup-plugin-visualizer',
    'typescript',
    'typescript-eslint',
    'vite',
  ];

  const pkg = readJson('package.json');
  const addedDeps = Object.keys(pkg.dependencies).filter((name) => !BASELINE_DEPS.includes(name));
  assert.deepEqual(addedDeps, [], `运行时依赖不得新增，实际新增：${addedDeps.join(', ')}`);

  const addedDev = Object.keys(pkg.devDependencies)
    .filter((name) => !BASELINE_DEV_DEPS.includes(name))
    .sort();
  assert.deepEqual(
    addedDev,
    ['c8', 'husky', 'lint-staged'],
    `devDependency 新增须恰好为裁定白名单，实际：${addedDev.join(', ')}`,
  );

  const serialized = JSON.stringify(pkg);
  assert.ok(!/playwright/i.test(serialized), '不得引入 Playwright（裁定 3b / AC-6 白名单）');
  // BETE-31 已有，勿重复引入（dependencies 里不得再出现）
  assert.ok(
    !('rollup-plugin-visualizer' in pkg.dependencies),
    'rollup-plugin-visualizer 为 BETE-31 已有 devDependency，勿重复引入',
  );
});
