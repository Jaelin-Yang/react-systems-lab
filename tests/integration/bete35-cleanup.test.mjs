/**
 * BETE-35 收尾批次 qa 验收测试 — 按 issue AC / 5 项逐项对应。
 *
 *  - AC-1（项 1）：.npmrc legacy-peer-deps 留档分支 —— 上游未修复时原样保留，
 *    且文件内注释须记录原因（eslint-plugin-jsx-a11y peer 与 eslint 10 不齐）。
 *  - AC-2（项 2）：.env.example MSW 演示口径 —— VITE_ENABLE_MSW 仅注释示例
 *    （不得存在生效行，防复制 .env 产出 MSW 开启的生产构建），三句话（用途 /
 *    默认值 / Demo 口径）齐全；VITE_BASE 注明仅 shell/CI 生效、写入 .env 无效。
 *  - AC-3（项 3）：vite.config.ts 不改行为 —— base 仍走 process.env（行为面由
 *    bete34-phase7.test.mjs 的 loadConfigFromFile 用例验证），loadEnv 属行为
 *    变更、获批前不得引入。
 *  - AC-4（项 4）：grep 退出码三分支 —— check.sh 提取真实门禁块行为面实测
 *    （rc=0 拦截 / rc=1 通过 / rc=2 真错误拦截），ci.yml 同命令同序 + bash -e
 *    下先 || grep_rc=$? 捕获的接线断言。
 *  - AC-5（项 5）：bete34-phase7.test.mjs 白盒抗脆化后的 14 例由全量套件运行
 *    验证（本文件不复跑，嵌套运行会递归）；「289 只增不破」以套件实际计数为准。
 *  - AC（零新依赖）：package.json / package-lock.json 与基线的 diff 为空由 qa
 *    实跑 git diff 验证并附评论（测试不锚定提交 SHA，避免浅克隆下碎）。
 *
 * 只读仓库文件 + 起子进程跑提取出的门禁块，不 import 业务代码、不 mock 内部实现。
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

function read(relPath) {
  return readFileSync(join(root, relPath), 'utf8');
}

// ── AC-1 / 项 1：.npmrc legacy-peer-deps 留档（上游未修复分支） ──────────────

test('AC-1: .npmrc 保留 legacy-peer-deps=true 并留档原因（eslint-plugin-jsx-a11y peer 不含 eslint 10）', () => {
  const npmrc = read('.npmrc');
  assert.match(npmrc, /^legacy-peer-deps=true$/m, '上游未修复，legacy-peer-deps 必须原样保留');
  assert.match(
    npmrc,
    /eslint-plugin-jsx-a11y/,
    '留档注释须记录起因插件（上游未修复分支的书面说明）',
  );
  assert.match(npmrc, /ERESOLVE|peer/i, '留档注释须说明 peer 冲突原因');
});

// ── AC-2 / 项 2：.env.example MSW 演示口径 + VITE_BASE 注明 ─────────────────

test('AC-2: .env.example 的 VITE_ENABLE_MSW 仅注释示例，无生效行', () => {
  const envExample = read('.env.example');
  assert.ok(
    !/^VITE_ENABLE_MSW=/m.test(envExample),
    '不得存在生效的 VITE_ENABLE_MSW=… 行（复制 .env.example → .env 会产出 MSW 开启的生产构建）',
  );
  assert.match(
    envExample,
    /^#\s*VITE_ENABLE_MSW=true$/m,
    '须保留注释示例行 # VITE_ENABLE_MSW=true',
  );
});

test('AC-2: .env.example 补齐 VITE_ENABLE_MSW 三句话（用途 / 默认值 / Demo 口径）', () => {
  const envExample = read('.env.example');
  const block = envExample.split('# VITE_ENABLE_MSW=true')[0];
  assert.match(block, /用途/, '缺「用途」说明');
  assert.match(block, /默认值/, '缺「默认值」说明（常规生产默认关闭）');
  assert.match(block, /Demo/, '缺「Demo 口径」说明（deploy.yml 注入）');
  assert.match(block, /随包公开|无密钥/, 'Demo 口径须写明 mock 数据随包公开、无密钥');
});

test('AC-2: .env.example 的 VITE_BASE 注明仅 shell/CI 生效、写入 .env 无效', () => {
  const envExample = read('.env.example');
  assert.ok(!/^VITE_BASE=/m.test(envExample), 'VITE_BASE 须保持注释示例（写入 .env 实际无效）');
  // 锚定 VITE_BASE 小节（「构建 base 子路径」注释起），避免其他小节的 CI 字样误过。
  const section = envExample.slice(envExample.indexOf('# 构建 base'));
  assert.ok(section.length > 0, '缺「构建 base 子路径」小节');
  assert.match(section, /shell \/ CI/, '须注明仅 shell / CI 环境变量注入生效');
  assert.match(section, /写入 \.env 文件无效/, '须写明写入 .env 文件无效');
});

// ── AC-3 / 项 3：vite.config.ts 不改行为（loadEnv 待批不得引入） ─────────────

test('AC-3: vite.config.ts 维持 process.env 读取，loadEnv 未获批不得引入', () => {
  const viteConfig = read('vite.config.ts');
  assert.ok(
    !/\bloadEnv\s*\(/.test(viteConfig),
    'loadEnv 属行为变更，BETE-35 项 3 提报待批、获批前不得引入（注释中的方案提及除外）',
  );
  assert.match(
    viteConfig,
    /base:\s*process\.env\.VITE_BASE\s*\?\?\s*'\/'/,
    'base 读取须维持 process.env.VITE_BASE（行为不变；行为面由 bete34-phase7 loadConfigFromFile 用例验证）',
  );
  assert.match(viteConfig, /读取口径/, '读取口径注释须与 ANALYZE 统一（项 3 交付物）');
});

// ── AC-4 / 项 4：grep 退出码三分支（check.sh 行为面 + ci.yml 接线） ──────────

/** 从 check.sh 原样提取门禁块（grep_rc=0 起至对应 fi），保证测的是真实交付代码。 */
function extractGateBlock() {
  const lines = read('scripts/check.sh').split('\n');
  const start = lines.findIndex((l) => l.trim() === 'grep_rc=0');
  assert.ok(start >= 0, 'check.sh 须含 grep_rc=0 捕获（项 4 三分支）');
  const end = lines.findIndex((l, i) => i > start && l === 'fi');
  assert.ok(end > start, 'check.sh 门禁 if 块结构异常，无法提取');
  return lines.slice(start, end + 1).join('\n');
}

/** 在临时 cwd 中运行提取出的门禁块（stub ok/bad 捕获判定结果）。 */
function runGate(setup) {
  const dir = mkdtempSync(join(tmpdir(), 'bete35-gate-'));
  try {
    setup(dir);
    const script = `ok() { echo "OK:$1"; }\nbad() { echo "BAD:$1"; }\n${extractGateBlock()}\n`;
    const res = spawnSync('bash', ['-c', script], { cwd: dir, encoding: 'utf8' });
    return `${res.stdout ?? ''}${res.stderr ?? ''}`;
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

test('AC-4: 门禁块 rc=0（有匹配）→ 拦截', () => {
  const out = runGate((dir) => {
    mkdirSync(join(dir, 'src'));
    writeFileSync(join(dir, 'src', 'bad.css'), 'a { color: red !important; }\n');
  });
  assert.match(out, /BAD:!important found in src\//, 'rc=0 必须拦截');
  assert.ok(!out.includes('OK:'), 'rc=0 不得走通过分支');
});

test('AC-4: 门禁块 rc=1（无匹配）→ 通过', () => {
  const out = runGate((dir) => {
    mkdirSync(join(dir, 'src'));
    writeFileSync(join(dir, 'src', 'clean.css'), 'a { color: red; }\n');
  });
  assert.match(out, /OK:no !important in src\//, 'rc=1 必须通过');
  assert.ok(!out.includes('BAD:'), 'rc=1 不得走拦截分支');
});

test('AC-4: 门禁块 rc=2（grep 自身失败，非无匹配）→ 拦截', () => {
  // src/ 不存在：grep -rn 报 No such file or directory、exit 2——旧逻辑会当作
  // 「无匹配」误放行，新逻辑必须拦截。
  const out = runGate(() => {});
  assert.match(out, /BAD:grep 检查自身失败/, 'rc=2 必须拦截（grep 检查自身失败）');
  assert.ok(!out.includes('OK:'), 'rc=2 不得与 rc=1 混同放行');
});

test('AC-4: ci.yml 同命令同序三分支 + bash -e 下先捕获退出码', () => {
  const ci = read('.github/workflows/ci.yml');
  assert.ok(!/if grep -rn '!important'/.test(ci), 'ci.yml 须弃用未区分退出码的 if grep 写法');
  assert.match(
    ci,
    /grep -rn '!important' src\/ \|\| grep_rc=\$\?/,
    'GH Actions bash -e 下须先 || grep_rc=$? 捕获',
  );
  assert.match(ci, /-eq 0/, '缺 rc=0 拦截分支');
  assert.match(ci, /-eq 1/, '缺 rc=1 通过分支');
  assert.match(ci, /grep failed with exit/, '缺 rc≥2 真错误拦截分支');
  // 同命令同序约定：check.sh 与 ci.yml 的 grep 命令一致。
  assert.match(
    read('scripts/check.sh'),
    /grep -rn '!important' src\/ 2>\/dev\/null \|\| grep_rc=\$\?/,
  );
});

// ── AC-5 / 项 5：白盒抗脆化交付物在位（14 例由全量套件验证） ─────────────────

test('AC-5: bete34-phase7.test.mjs 在位且改用行为面锚点（loadConfigFromFile / 早退条件对齐）', () => {
  const whitebox = read('tests/integration/bete34-phase7.test.mjs');
  assert.match(whitebox, /loadConfigFromFile/, '项 5 须以 vite 行为面替代源码字符串断言');
  assert.ok(
    !/source.*includes.*base: process\.env/.test(whitebox),
    '不得回退为 vite 源码字符串断言',
  );
  assert.match(
    whitebox,
    /当前基线\\s\*\d+|当前基线\s+\d+/,
    'README 基线断言须为定向匹配（抗脆化）',
  );
});
