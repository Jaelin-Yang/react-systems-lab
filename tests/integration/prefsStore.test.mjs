/**
 * BETE-27 T14（AC-3）：Zustand 偏好 store 与持久化兜底（真实执行，非文档承诺）。
 *  - 损坏兜底：三键写入非法值 / 类型错后 rehydrate 回落未设置快照（AC-3 硬性）；
 *  - sanitize 单测直驱：非对象 / 字段类型错 / 枚举越界 → 对应回落；
 *  - 未设置语义：sidebarCollapsed 为 null，ShellLayout 以 `?? isTablet` 回落断点默认；
 *  - 三键直接读写清零（裁定 2）：rsl: 字面量与存储调用仅存在于 store；
 *  - 服务端数据零入 store（规则 13 双向：api / feature hooks 不 import stores，
 *    store 不 import 数据层）。
 */
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
// localStorage shim 须先于 store 模块求值（import 按源码顺序执行）。
import '../helpers/render.mjs';
import {
  SIDEBAR_COLLAPSED_KEY,
  TABLE_DENSITY_KEY,
  THEME_MODE_KEY,
  sanitizePrefsSnapshot,
  usePrefsStore,
} from '@/stores/prefsStore';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const SRC = path.join(ROOT, 'src');
const STORE_FILE = path.join(SRC, 'stores', 'prefsStore.ts');
const RSL_KEYS = [SIDEBAR_COLLAPSED_KEY, THEME_MODE_KEY, TABLE_DENSITY_KEY];
const UNSET = { sidebarCollapsed: null, themeMode: 'light', tableDensity: 'default' };

/** 递归收集 src 下全部 .ts/.tsx（排除 .d.ts）。 */
function collect(dir, out = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) collect(full, out);
    else if (/\.tsx?$/.test(entry.name) && !entry.name.endsWith('.d.ts')) out.push(full);
  }
  return out;
}

const srcFiles = collect(SRC);

/** 提取静态/动态/再导出 import 的模块标识符（同 featureBoundaries.test.mjs 手法）。 */
function extractSpecifiers(source) {
  const specs = [];
  const re = /(?:from\s+|import\s*\(\s*|import\s+)['"]([^'"]+)['"]/g;
  let match;
  while ((match = re.exec(source)) !== null) specs.push(match[1]);
  return specs;
}

// 每条用例从「键缺失 + 未设置快照」起步，互不残留。
beforeEach(async () => {
  globalThis.localStorage.clear();
  await usePrefsStore.persist.rehydrate();
});

test('AC-3: 损坏兜底 — 三键非法值 rehydrate 后回退未设置快照', async () => {
  globalThis.localStorage.setItem(SIDEBAR_COLLAPSED_KEY, 'yes');
  globalThis.localStorage.setItem(THEME_MODE_KEY, '{"broken":true}');
  globalThis.localStorage.setItem(TABLE_DENSITY_KEY, 'huge');

  await usePrefsStore.persist.rehydrate();
  const state = usePrefsStore.getState();
  assert.equal(state.sidebarCollapsed, null, '非法侧栏值应回落未设置（null）');
  assert.equal(state.themeMode, 'light', '非法主题值应回落出厂值');
  assert.equal(state.tableDensity, 'default', '非法密度值应回落出厂值');

  // 只改主题触发回写：主题键清理为合法值、密度键随快照回写为出厂值；
  // 侧栏为 null（未设置）跳过写，原 'yes' 保持 —— 键缺失语义不被 'null' 字面量污染。
  usePrefsStore.getState().setThemeMode('light');
  assert.equal(globalThis.localStorage.getItem(THEME_MODE_KEY), 'light');
  assert.equal(globalThis.localStorage.getItem(TABLE_DENSITY_KEY), 'default');
  assert.equal(
    globalThis.localStorage.getItem(SIDEBAR_COLLAPSED_KEY),
    'yes',
    '侧栏 null 应跳过写（不落 null 字面量）',
  );
});

test('AC-3: sanitize 类型错回退 — persist merge 最后一道防线（单测直驱）', () => {
  assert.deepEqual(sanitizePrefsSnapshot(undefined), UNSET, 'undefined 应回未设置快照');
  assert.deepEqual(sanitizePrefsSnapshot(null), UNSET, 'null 应回未设置快照');
  assert.deepEqual(sanitizePrefsSnapshot(42), UNSET, '非对象应回未设置快照');
  assert.deepEqual(
    sanitizePrefsSnapshot({ sidebarCollapsed: 'true', themeMode: 5, tableDensity: ['compact'] }),
    UNSET,
    '字段类型错 / 枚举越界应逐字段回落',
  );
  assert.deepEqual(
    sanitizePrefsSnapshot({ sidebarCollapsed: false, themeMode: 'system', tableDensity: 'cozy' }),
    { sidebarCollapsed: false, themeMode: 'system', tableDensity: 'cozy' },
    '合法快照应原样通过',
  );
  // 部分字段合法时：合法字段保留，非法字段各自回落。
  assert.deepEqual(
    sanitizePrefsSnapshot({ themeMode: 'system', tableDensity: 'huge' }),
    { sidebarCollapsed: null, themeMode: 'system', tableDensity: 'default' },
    '应逐字段收窄而非整包丢弃',
  );
});

test('AC-3: 未设置语义 — sidebarCollapsed null，ShellLayout 断点默认回落保留', async () => {
  assert.equal(
    usePrefsStore.getState().sidebarCollapsed,
    null,
    '空存储侧栏应为 null（而非 false，保住 isTablet 回落）',
  );
  const shell = readFileSync(path.join(SRC, 'app', 'layouts', 'ShellLayout.tsx'), 'utf8');
  assert.match(shell, /sidebarCollapsed \?\? isTablet/, 'ShellLayout 应保留断点默认回落');
  assert.ok(
    !/localStorage\s*\.\s*(getItem|setItem|removeItem)/.test(shell),
    'ShellLayout 不应再直接读写存储',
  );
});

test('AC-3: 三键字面量与存储调用仅存在于 stores/prefsStore.ts（裁定 2 清零）', () => {
  const violations = [];
  for (const file of srcFiles) {
    if (file === STORE_FILE) continue; // store 是三键字面量与读写的唯一合法处
    const source = readFileSync(file, 'utf8');
    const rel = path.relative(SRC, file);
    for (const key of RSL_KEYS) {
      if (source.includes(key)) violations.push(`${rel} → 键字面量 ${key}`);
    }
    if (/localStorage\s*\.\s*(getItem|setItem|removeItem)/.test(source)) {
      violations.push(`${rel} → 直接存储调用`);
    }
  }
  assert.deepEqual(violations, [], `三键直接读写应清零（仅 store）：\n${violations.join('\n')}`);

  // 正向兜底：三键字面量确实集中在 store（防止键改名后清零断言空转）。
  const storeSource = readFileSync(STORE_FILE, 'utf8');
  for (const key of RSL_KEYS) {
    assert.ok(storeSource.includes(key), `store 应集中管理键 ${key}`);
  }
});

test('AC-3: 服务端数据零入 store — api / feature hooks 不 import stores，store 不依赖数据层', () => {
  const violations = [];

  // src/api 与 features/*/hooks（queries 所在）不得写 store。
  const serverDataFiles = srcFiles.filter((file) => {
    const rel = path.relative(SRC, file);
    return (
      rel.startsWith(`api${path.sep}`) ||
      (/^features[/\\][^/\\]+[/\\]hooks[/\\]/.test(rel) && rel.endsWith('queries.ts'))
    );
  });
  assert.ok(serverDataFiles.length > 0, '应至少收集到一个服务端数据文件');
  for (const file of serverDataFiles) {
    const source = readFileSync(file, 'utf8');
    for (const spec of extractSpecifiers(source)) {
      if (spec === '@/stores' || spec.startsWith('@/stores/')) {
        violations.push(`${path.relative(SRC, file)} → ${spec}`);
      }
    }
  }

  // 反向：store 不得依赖请求层 / feature（规则 13 分工）。
  const storeSource = readFileSync(STORE_FILE, 'utf8');
  for (const spec of extractSpecifiers(storeSource)) {
    if (
      spec.startsWith('@/api') ||
      spec.startsWith('@/features') ||
      spec.startsWith('@tanstack') ||
      spec === 'axios'
    ) {
      violations.push(`stores/prefsStore.ts → ${spec}`);
    }
  }

  assert.deepEqual(violations, [], `服务端数据与 store 双向隔离：\n${violations.join('\n')}`);
});
