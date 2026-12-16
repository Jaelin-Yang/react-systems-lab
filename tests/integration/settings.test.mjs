/**
 * BETE-23 / UI-08 系统设置页（wireframe §5 / plan §12.5）。
 *  - AC-5（设置页部分）：页头 / 外观单选（深色 Disabled·规划中）/ 布局 Switch + 密度
 *    Select / 效果预览卡 / 状态行 / 底部持久化说明，全部可 SSR 直接渲染；
 *  - 偏好持久化（T14 起经 prefsStore）：store 动作写 rsl: 三 legacy 键、
 *    rehydrate ≈ 刷新恢复、恢复默认写回出厂字符串（localStorage 模拟）；
 *  - 每次变更 message「已应用」+ aria-live 播报，恢复默认经 ConfirmDialog 二次确认；
 *  - T20（裁定 4）：单一 settingsPrefsSchema + 单 useForm、setValue+trigger 校验
 *    通过即写 store、无整体提交；页面级断言补 AC-5（刷新恢复 / 损坏回退默认值）；
 *  - AC-6：features/settings 不 import mock 文件；
 *  - 窄屏：双栏→单栏堆叠、触控区域 ≥36px（源码级 less 断言）。
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { URL } from 'node:url';
import { createElement } from 'react';
import { renderToString } from '../helpers/render.mjs';
import SettingsPage from '@/features/settings/SettingsPage';
import SettingsView from '@/features/settings/SettingsView';
import { settingsPrefsSchema } from '@/features/settings/settingsPrefsSchema';
import { DEFAULT_PREFS, DENSITY_OPTIONS, densityLabel } from '@/features/settings/prefs';
import {
  SIDEBAR_COLLAPSED_KEY,
  TABLE_DENSITY_KEY,
  THEME_MODE_KEY,
  usePrefsStore,
} from '@/stores/prefsStore';

const SETTINGS_SRC = new URL('../../src/features/settings/', import.meta.url);

function readSource(file) {
  return readFileSync(new URL(file, SETTINGS_SRC), 'utf8');
}

function countH1(html) {
  return (html.match(/<h1[\s>]/g) ?? []).length;
}

function noop() {}

const DEFAULT_PROPS = {
  prefs: { ...DEFAULT_PREFS },
  announcement: '',
  onThemeChange: noop,
  onSidebarCollapsedChange: noop,
  onDensityChange: noop,
  onReset: noop,
};

function renderView(extra = {}) {
  return renderToString(createElement(SettingsView, { ...DEFAULT_PROPS, ...extra }));
}

test('AC-5: 页头唯一 h1 + 描述 + 恢复默认按钮 + 状态行与底部说明', () => {
  const html = renderView();
  assert.equal(countH1(html), 1, '应有且仅有一个 h1');
  assert.match(html, /<h1[^>]*>系统设置<\/h1>/, '页头标题缺失');
  assert.ok(html.includes('偏好即时生效并保存在本地'), '页头描述缺失');
  assert.ok(html.includes('恢复默认'), '恢复默认按钮缺失');
  assert.ok(html.includes('全部即时生效并持久化'), '状态行缺失');
  assert.ok(
    html.includes('偏好保存在 localStorage，清除站点数据将丢失'),
    '底部持久化说明缺失（wireframe §5）',
  );
  assert.ok(html.includes('效果预览'), '效果预览卡标题缺失');
  assert.ok(html.includes('偏好设置'), '表单卡标题缺失');
});

test('AC-5: 外观单选 — 浅色/跟随系统可选，深色 Disabled + 规划中标记', () => {
  const html = renderView();
  assert.ok(html.includes('浅色'), '「浅色」选项缺失');
  assert.ok(html.includes('跟随系统'), '「跟随系统」选项缺失');
  assert.ok(html.includes('深色'), '「深色」选项缺失');
  assert.ok(html.includes('规划中'), '「规划中」Tag 缺失');
  const darkRadio = (html.match(/<input[^>]*value="dark"[^>]*>/g) ?? []).join('');
  assert.ok(darkRadio.includes('disabled'), '深色单选应 disabled（范围裁决）');
  assert.equal((html.match(/<input[^>]*type="radio"/g) ?? []).length, 3, '外观应有 3 个单选项');
  assert.match(html, /aria-labelledby="settings-theme-label"/, 'Radio.Group 可访问名称缺失');
  assert.ok(html.includes('主题模式'), '主题模式标签缺失');
});

test('AC-5: 布局字段 — 侧栏 Switch + 密度 Select 与提示文案', () => {
  const html = renderView();
  assert.match(html, /aria-label="默认折叠侧栏"/, 'Switch 可访问名称缺失');
  assert.ok(html.includes('影响新会话的初始状态'), 'Switch 提示缺失');
  assert.match(html, /aria-label="表格密度"/, 'Select 可访问名称缺失');
  assert.ok(html.includes('映射表格行高（紧凑 / 默认 / 宽松）'), '密度提示缺失');
  for (const option of DENSITY_OPTIONS) {
    assert.ok(html.includes(option.label), `密度选项「${option.label}」缺失`);
  }
});

test('AC-5: 效果预览 — 主题/侧栏/密度三块随 prefs 即时更新', () => {
  const expanded = renderView();
  assert.ok(expanded.includes('当前主题'), '当前主题行缺失');
  assert.ok(expanded.includes('浅色'), '默认主题预览应为浅色');
  assert.ok(expanded.includes('展开'), '默认侧栏预览应为展开');
  assert.ok(expanded.includes('演示条目 A'), '密度示意行缺失');
  assert.match(expanded, /data-density="default"/, '默认密度 data 属性缺失');

  const collapsed = renderView({
    prefs: { sidebarCollapsed: true, themeMode: 'system', tableDensity: 'compact' },
  });
  assert.ok(collapsed.includes('跟随系统（当前浅色）'), '跟随系统预览文案缺失');
  assert.ok(collapsed.includes('折叠'), '折叠侧栏预览缺失');
  assert.ok(collapsed.includes('紧凑'), '紧凑密度预览缺失');
  assert.match(collapsed, /data-density="compact"/, '紧凑密度 data 属性缺失');
  assert.match(collapsed, /miniSidebarCollapsed/, '折叠迷你侧栏样式类缺失');
});

test('AC-5: 变更播报 aria-live=polite（spec §6）', () => {
  const html = renderView({ announcement: '已应用' });
  assert.match(html, /aria-live="polite"/, 'aria-live 区缺失');
  assert.ok(html.includes('已应用'), '播报内容缺失');
  const pageHtml = renderToString(createElement(SettingsPage));
  assert.match(pageHtml, /aria-live="polite"/, '整页播报区缺失');
  // ConfirmDialog 未打开时不渲染（antd Modal open=false），文案断言走源码级。
  const page = readSource('SettingsPage.tsx');
  assert.ok(page.includes('恢复默认设置？'), '恢复默认 ConfirmDialog 标题缺失');
  assert.ok(page.includes('浅色主题、侧栏展开、默认密度'), '确认描述缺失');
});

test('偏好持久化：store 动作写 rsl 三 legacy 键 + 刷新恢复 + 恢复默认（localStorage 模拟）', async () => {
  globalThis.localStorage.clear();
  await usePrefsStore.persist.rehydrate();
  const initial = usePrefsStore.getState();
  assert.equal(initial.sidebarCollapsed, null, '空存储侧栏应为未设置（null）');
  assert.equal(initial.themeMode, 'light', '空存储主题应回落出厂值');
  assert.equal(initial.tableDensity, 'default', '空存储密度应回落出厂值');

  // 行为等价：动作 → 三键 plain-string 写入（与迁移前逐字节一致）
  usePrefsStore.getState().setSidebarCollapsed(true);
  usePrefsStore.getState().setThemeMode('system');
  usePrefsStore.getState().setTableDensity('cozy');
  assert.equal(globalThis.localStorage.getItem(SIDEBAR_COLLAPSED_KEY), 'true');
  assert.equal(globalThis.localStorage.getItem(THEME_MODE_KEY), 'system');
  assert.equal(globalThis.localStorage.getItem(TABLE_DENSITY_KEY), 'cozy');

  // 刷新恢复：rehydrate 从三键回填（等价页面刷新）
  await usePrefsStore.persist.rehydrate();
  const restored = usePrefsStore.getState();
  assert.equal(restored.sidebarCollapsed, true, '刷新后侧栏偏好应恢复');
  assert.equal(restored.themeMode, 'system', '刷新后主题偏好应恢复');
  assert.equal(restored.tableDensity, 'cozy', '刷新后密度偏好应恢复');

  // 恢复默认：三键写回出厂字符串（ui-regression 浏览器断言同值）
  usePrefsStore.getState().resetPrefs();
  assert.equal(globalThis.localStorage.getItem(SIDEBAR_COLLAPSED_KEY), 'false');
  assert.equal(globalThis.localStorage.getItem(THEME_MODE_KEY), 'light');
  assert.equal(globalThis.localStorage.getItem(TABLE_DENSITY_KEY), 'default');
  const afterReset = usePrefsStore.getState();
  assert.deepEqual(
    {
      sidebarCollapsed: afterReset.sidebarCollapsed,
      themeMode: afterReset.themeMode,
      tableDensity: afterReset.tableDensity,
    },
    { ...DEFAULT_PREFS },
    '恢复默认应回出厂值',
  );

  assert.equal(densityLabel('compact'), '紧凑');
  assert.equal(densityLabel('default'), '默认');
  assert.equal(densityLabel('cozy'), '宽松');
});

test('AC-5: 每次变更 message「已应用」+ 恢复默认「已恢复默认」（源码级）', () => {
  const page = readSource('SettingsPage.tsx');
  assert.match(
    page,
    /message\.success\(\{\s*content:\s*'已应用',\s*duration:\s*2\s*\}\)/,
    '变更应 message「已应用」2s',
  );
  assert.match(
    page,
    /message\.success\(\{\s*content:\s*'已恢复默认',\s*duration:\s*2\s*\}\)/,
    '恢复默认应 message「已恢复默认」',
  );
  // aria-live 播报的时间戳前缀（已应用 HH:mm:ss / 已恢复默认 HH:mm:ss）不再做源码断言：
  // 走 ui-regression.test.mjs 的浏览器行为实测（切换主题 / 恢复默认后正则实测内容变化）。
  assert.ok(page.includes('ConfirmDialog'), '恢复默认应经 ConfirmDialog 二次确认');
  assert.ok(page.includes('resetPrefs()'), '确认后应调用 resetPrefs');

  // T14（裁定 2 收口原「不引入 Zustand」范围裁决）：状态改由全局 store 提供；
  // 三键字面量与直接读写的清零断言在 tests/integration/prefsStore.test.mjs。
  assert.ok(page.includes('usePrefsStore'), '设置页应经 usePrefsStore 读写偏好');
});

test('AC-6: 页面级偏好为本地明确标记，features/settings 不 import mock 文件', () => {
  const files = ['SettingsPage.tsx', 'SettingsView.tsx', 'prefs.ts'];
  for (const file of files) {
    const source = readSource(file);
    const imports = source.match(/^import[\s\S]*?from\s+['"][^'"]+['"];?$/gm) ?? [];
    for (const statement of imports) {
      assert.ok(!/mock/i.test(statement), `${file} 不应 import mock：${statement}`);
    }
  }
});

test('AC-5: 窄屏可用 — 双栏堆叠 / 触控 ≥36px（源码级 less 断言）', () => {
  const less = readSource('SettingsView.module.less');
  assert.match(less, /grid-template-columns:\s*minmax\(0, 1fr\) minmax\(0, 1fr\)/, '桌面双栏缺失');
  assert.match(
    less,
    /@media \(max-width: 1199px\)[\s\S]*?grid-template-columns:\s*minmax\(0, 1fr\)/,
    '平板起应堆叠为单列（预览置底由 DOM 顺序保证）',
  );
  const mobile = less.match(/@media \(max-width: 767px\)[\s\S]*$/)?.[0] ?? '';
  assert.match(mobile, /ant-radio-wrapper[\s\S]*?min-height:\s*36px/, '单选触控 ≥36px 缺失');
  assert.match(mobile, /ant-switch[\s\S]*?min-width:\s*36px/, 'Switch 命中区 ≥36px 缺失');
  assert.match(mobile, /ant-select[\s\S]*?min-height:\s*36px/, 'Select 触控 ≥36px 缺失');
  assert.ok(!less.includes('!important'), '设置页样式不得使用 !important');
});

test('T20 裁定 4：单 useForm + zodResolver(settingsPrefsSchema)，改动即生效、无整体提交', () => {
  const page = readSource('SettingsPage.tsx');
  assert.ok(page.includes('useForm<SettingsPrefsValues>'), '应以单 useForm 承载表单');
  assert.ok(page.includes('zodResolver(settingsPrefsSchema)'), '校验应挂 settingsPrefsSchema');
  assert.ok(
    page.includes('setValue(') && page.includes('trigger('),
    '字段变更应走 setValue + trigger',
  );
  assert.ok(page.includes('watch('), '字段变更应经 watch 读回生效值（裁定 4）');
  assert.ok(!page.includes('handleSubmit'), '不做整体提交（无 handleSubmit）');
  assert.ok(
    !page.includes('onSubmit') && !page.includes('type="submit"'),
    '无提交按钮（UI-08 已验收交互不变）',
  );
  assert.ok(page.includes('reset(DEFAULT_PREFS)'), '恢复默认应 form.reset(出厂值)');
  assert.ok(page.includes('resetPrefs()'), '恢复默认应同时重置 store');
  assert.ok(
    page.includes("from './settingsPrefsSchema'"),
    '类型与 schema 应同源自 settingsPrefsSchema',
  );
});

test('T20 裁定 4：settingsPrefsSchema 单一来源 —— 出厂值过校验、越界值拒绝', () => {
  assert.ok(
    settingsPrefsSchema.safeParse({ ...DEFAULT_PREFS }).success,
    'DEFAULT_PREFS 必须通过 schema（编译期同构 + 运行期校验）',
  );
  assert.deepEqual(
    Object.keys(settingsPrefsSchema.shape).sort(),
    ['sidebarCollapsed', 'tableDensity', 'themeMode'],
    'schema 应覆盖三字段',
  );
  const rejects = (value) => settingsPrefsSchema.safeParse(value).success === false;
  assert.ok(rejects({ ...DEFAULT_PREFS, themeMode: 'dark' }), 'dark 不在本范围（规划中）');
  assert.ok(rejects({ ...DEFAULT_PREFS, sidebarCollapsed: 'true' }), '侧栏必须为布尔');
  assert.ok(rejects({ ...DEFAULT_PREFS, tableDensity: 'huge' }), '密度枚举外拒绝');
});

test('AC-5 页面级：刷新恢复按持久化值渲染；localStorage 损坏回退默认值', async () => {
  // zustand v5 的服务端快照是 getInitialState()（node_modules/zustand/esm/react.mjs），
  // renderToString(SettingsPage) 恒为出厂值、观测不到 rehydrate 后状态 —— 页面级断言
  // 取页面同构路径：storage → rehydrate → store → 页面构造 prefs → 视图渲染。
  const prefsFromStore = () => {
    const s = usePrefsStore.getState();
    return {
      sidebarCollapsed: s.sidebarCollapsed ?? false,
      themeMode: s.themeMode,
      tableDensity: s.tableDensity,
    };
  };
  // 页面确实按 store 构造 prefs（同构断言，防页面与本测试路径漂移）。
  const page = readSource('SettingsPage.tsx');
  assert.ok(page.includes('sidebarCollapsed ?? false'), '页面应以 store 构造 prefs（null → 展开）');
  assert.ok(page.includes('prefs={prefs}'), '视图应接收页面构造的 prefs');

  // 阶段 1：三键直接落存储 → rehydrate（等价刷新）→ 页面按持久化偏好渲染。
  globalThis.localStorage.clear();
  globalThis.localStorage.setItem(SIDEBAR_COLLAPSED_KEY, 'true');
  globalThis.localStorage.setItem(THEME_MODE_KEY, 'system');
  globalThis.localStorage.setItem(TABLE_DENSITY_KEY, 'compact');
  await usePrefsStore.persist.rehydrate();
  const restoredPrefs = prefsFromStore();
  assert.deepEqual(
    restoredPrefs,
    { sidebarCollapsed: true, themeMode: 'system', tableDensity: 'compact' },
    '刷新后 store 应恢复持久化偏好',
  );
  const restored = renderView({ prefs: restoredPrefs });
  assert.ok(restored.includes('跟随系统（当前浅色）'), '刷新后应恢复主题偏好');
  assert.ok(restored.includes('折叠'), '刷新后应恢复侧栏偏好');
  assert.match(restored, /data-density="compact"/, '刷新后应恢复密度偏好');

  // 阶段 2：三键写入损坏值 → rehydrate 回落（store sanitize 兜底）→ 页面按默认值渲染。
  globalThis.localStorage.setItem(SIDEBAR_COLLAPSED_KEY, 'garbage');
  globalThis.localStorage.setItem(THEME_MODE_KEY, 'neon');
  globalThis.localStorage.setItem(TABLE_DENSITY_KEY, 'huge');
  await usePrefsStore.persist.rehydrate();
  const fallbackPrefs = prefsFromStore();
  assert.deepEqual(
    fallbackPrefs,
    { sidebarCollapsed: false, themeMode: 'light', tableDensity: 'default' },
    '损坏存储 rehydrate 后应回落默认值',
  );
  const fallback = renderView({ prefs: fallbackPrefs });
  assert.ok(!fallback.includes('跟随系统（当前浅色）'), '损坏后不应保留跟随系统预览');
  assert.ok(fallback.includes('展开'), '损坏后侧栏应回默认展开');
  assert.ok(fallback.includes('浅色'), '损坏后主题应回默认浅色');
  assert.match(fallback, /data-density="default"/, '损坏后密度应回默认');

  // 恢复现场（后续无依赖，保持存储干净）。
  globalThis.localStorage.clear();
  await usePrefsStore.persist.rehydrate();
});
