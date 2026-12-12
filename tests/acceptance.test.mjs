/**
 * BETE-20 / UI-01 验收测试（QA 维护，仅测试代码）。
 * 运行：npm test（node --test，Node 内置测试运行器，零新增依赖）。
 *
 * 覆盖 issue 验收清单中可静态断言的条目：
 *  - AC (a) Token 集中：页面/组件样式无硬编码色值、间距刻度外数值
 *  - AC (b) getDesignToken 快照（转执行 scripts/verify-theme.ts，20 条断言）
 *  - AC (c) src/ 零 !important
 *  - AC (d) lint / typecheck / build / prettier 工具链全绿
 *  - AC (f) 旧变量 --space-page / --radius-card 已删除且无残留引用
 * AC (e)（浏览器计算样式）需 dev server + 浏览器，不在本套件内，见 issue 评论。
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import process from 'node:process';
import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

function run(cmd, args) {
  return execFileSync(cmd, args, { cwd: root, encoding: 'utf8', stdio: 'pipe' });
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

// ── AC (b)：getDesignToken 快照 + tokens.css ↔ antdTheme 同值 ──
test('AC (b): scripts/verify-theme.ts 全部断言通过', () => {
  const out = run(process.execPath, ['scripts/verify-theme.ts']);
  assert.match(out, /全部断言通过/);
  const passCount = (out.match(/^PASS/gm) || []).length;
  const failCount = (out.match(/^FAIL/gm) || []).length;
  assert.equal(failCount, 0, `存在 FAIL:\n${out}`);
  assert.ok(passCount >= 20, `PASS 数 ${passCount} < 20`);
  // 关键 AC 断言必须真实出现
  assert.match(out, /borderRadiusLG: 8 === 8/);
  assert.match(out, /borderRadiusSM: 6 === 6/);
  assert.match(out, /colorSplit: "#E5E7EB" === "#E5E7EB"/);
});

// ── AC (c)：零 !important ───────────────────────────────────────
test('AC (c): grep -rn "!important" src/ 零命中', () => {
  const hits = srcFiles(['.css', '.less', '.ts', '.tsx']).filter((f) =>
    readFileSync(f, 'utf8').includes('!important'),
  );
  assert.deepEqual(hits, []);
});

// ── AC (f)：旧变量已删除且无残留引用 ────────────────────────────
test('AC (f): --space-page / --radius-card 全库（src/）无残留', () => {
  const legacy = ['--space-page', '--radius-card'];
  const hits = [];
  for (const f of srcFiles(['.css', '.less', '.ts', '.tsx'])) {
    const text = readFileSync(f, 'utf8');
    for (const v of legacy) if (text.includes(v)) hits.push(`${f}: ${v}`);
  }
  assert.deepEqual(hits, []);
});

// ── AC (a)：Token 集中，页面/组件样式无硬编码色值 ──────────────
test('AC (a): 页面/组件样式文件（*.less / global.css）无硬编码色值', () => {
  const styleFiles = [
    join(root, 'src', 'App.module.less'),
    join(root, 'src', 'styles', 'global.css'),
  ];
  for (const f of styleFiles) {
    const text = stripComments(readFileSync(f, 'utf8'));
    const hex = text.match(/#[0-9a-fA-F]{3,8}\b/g) || [];
    const rgb = text.match(/\b(rgba?|hsla?)\(/g) || [];
    assert.deepEqual(hex, [], `${f} 含硬编码 hex: ${hex}`);
    assert.deepEqual(rgb, [], `${f} 含硬编码 rgb()/hsl(): ${rgb}`);
  }
});

test('AC (a): App.module.less 间距声明只用 --space-* 变量（无刻度外 px）', () => {
  const text = stripComments(readFileSync(join(root, 'src', 'App.module.less'), 'utf8'));
  const decls = text.match(/(?:^|[;{])\s*(margin|padding|gap)[^;]*;/gm) || [];
  for (const d of decls) {
    // 允许：var(--space-*)、0、100%；禁止其它裸 px 数值
    const lengths = d.match(/\d+(?:\.\d+)?px/g) || [];
    assert.deepEqual(lengths, [], `间距声明含刻度外 px: ${d.trim()}`);
  }
});

test('AC (a): App.tsx 的 style 属性不写死色值（一律 var(--token)）', () => {
  const text = stripComments(readFileSync(join(root, 'src', 'App.tsx'), 'utf8'));
  const styleLines = text.split('\n').filter((l) => l.includes('style='));
  for (const l of styleLines) {
    assert.ok(
      !/#([0-9a-fA-F]{3,8})/.test(l) && !/\b(rgba?|hsla?)\(/.test(l),
      `style 属性含硬编码色值: ${l.trim()}`,
    );
  }
});

// ── AC (d)：工具链全绿 ──────────────────────────────────────────
test('AC (d): npm run lint 通过', { timeout: 120_000 }, () => {
  run('npm', ['run', 'lint']);
});

test('AC (d): npm run typecheck 通过', { timeout: 120_000 }, () => {
  run('npm', ['run', 'typecheck']);
});

test('AC (d): npm run build 通过', { timeout: 180_000 }, () => {
  run('npm', ['run', 'build']);
});

test('AC (d): npx prettier --check . 通过', { timeout: 120_000 }, () => {
  run('npx', ['prettier', '--check', '.']);
});
