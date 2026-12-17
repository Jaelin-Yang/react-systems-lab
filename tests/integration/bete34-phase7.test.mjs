/**
 * BETE-34 Phase 7（T30–T33）AC 白盒断言 —— 随四阶段提交逐步扩展（只增不破）。
 * T30（AC-1）：CI workflow 触发与步骤构成、无 Secrets、Node/npm 版本三处同源。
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
