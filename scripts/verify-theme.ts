/**
 * 主题一致性校验（docs/ui-design-spec.md §8 第 5 项）：
 *  1. getDesignToken(antdTheme) 关键 token 快照断言；
 *  2. 弹层组件圆角经样式抽取实测（组件级作用域 CSS 变量）；
 *  3. tokens.css CSS 变量与 antd token 同值断言（防改一处漏一处）。
 *
 * 运行：node scripts/verify-theme.ts   （Node ≥ 22.6，原生 TypeScript type stripping）
 */
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { createElement as h } from 'react';
import { renderToString } from 'react-dom/server';
import { ConfigProvider, Modal, Drawer, Dropdown, Popover, Card, Button } from 'antd';
import { StyleProvider, extractStyle, createCache } from '@ant-design/cssinjs';
import { antdTheme } from '../src/theme/antdTheme.ts';

const require = createRequire(import.meta.url);
const getDesignToken = require('antd/lib/theme/getDesignToken').default as (
  theme: unknown,
) => Record<string, unknown> & { components?: Record<string, Record<string, unknown>> };

let failures = 0;
function assert(name: string, actual: unknown, expected: unknown): void {
  const ok = actual === expected;
  console.log(
    `${ok ? 'PASS' : 'FAIL'}  ${name}: ${JSON.stringify(actual)}${ok ? ' === ' : ' !== '}${JSON.stringify(expected)}`,
  );
  if (!ok) failures += 1;
}
/**
 * 值归一：大小写不敏感（tokens.css 小写 / antd 大写）；
 * 小数尾零不敏感（spec §2.9 写作 0.10，prettier 规范化 CSS 为 0.1，数值相同）。
 */
function normalizeValue(v: string): string {
  return v.toLowerCase().replace(/(\.\d*?)0+(?!\d)/g, '$1');
}
function assertColor(name: string, actual: string | undefined, expected: string): void {
  const ok = actual !== undefined && normalizeValue(actual) === normalizeValue(expected);
  console.log(
    `${ok ? 'PASS' : 'FAIL'}  ${name}: ${JSON.stringify(actual)} ≡ ${JSON.stringify(expected)} (case/尾零不敏感)`,
  );
  if (!ok) failures += 1;
}

// ── 1. getDesignToken 快照断言（AC） ─────────────────────────────
console.log('== 1. getDesignToken(antdTheme) 快照断言 ==');
const t = getDesignToken(antdTheme) as Record<string, string | number>;
assert('borderRadiusLG', t.borderRadiusLG, 8);
assert('borderRadiusSM', t.borderRadiusSM, 6);
assert('colorSplit', t.colorSplit, '#E5E7EB');
assert('colorPrimaryHover（§5.3 主按钮 Hover）', t.colorPrimaryHover, '#1D4ED8');

// ── 2. 弹层圆角：样式抽取实测（组件 token 作用域变量） ──────────
console.log('== 2. 弹层圆角作用域变量实测 ==');
const cache = createCache();
renderToString(
  h(
    StyleProvider,
    { cache },
    h(
      ConfigProvider,
      { theme: antdTheme },
      h(Modal, { open: true, title: 'M', footer: null }, 'b'),
      h(Drawer, { open: true, title: 'D' }, 'b'),
      h(
        Dropdown,
        { open: true, menu: { items: [{ key: '1', label: 'x' }] } },
        h(Button, null, 't'),
      ),
      h(Popover, { open: true, title: 'P' }, h(Button, null, 't')),
      h(Card, { title: 'C' }, 'b'),
    ),
  ),
);
const css = extractStyle(cache, { plain: false });
for (const scope of ['ant-modal-css-var', 'ant-drawer', 'ant-dropdown-css-var', 'ant-popover']) {
  const re = new RegExp(`\\.${scope}\\{[^}]*--ant-border-radius-lg:([^;}]+)`);
  const m = css.match(re);
  assert(`.${scope} 作用域 --ant-border-radius-lg`, m?.[1]?.trim(), '10px');
}
assert(
  'Card 圆角走 --ant-border-radius-lg（全局 8px 档）',
  /\.ant-card\{[^}]*border-radius:var\(--ant-border-radius-lg\)/.test(css),
  true,
);
assert(
  '主按钮 Hover --ant-color-primary-hover（§5.3）',
  css.match(/--ant-color-primary-hover:([^;}]+)/)?.[1]?.trim(),
  '#1D4ED8',
);
assert(
  '次按钮 Hover 底 --ant-button-default-hover-bg（§5.3）',
  css.match(/--ant-button-default-hover-bg:([^;}]+)/)?.[1]?.trim(),
  '#F9FAFB',
);

// ── 3. tokens.css 与 antd token 同值 ─────────────────────────────
console.log('== 3. tokens.css ↔ antdTheme 同值断言 ==');
const cssVars = new Map<string, string>();
const tokensCss = readFileSync(new URL('../src/styles/tokens.css', import.meta.url), 'utf8');
for (const m of tokensCss.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) {
  cssVars.set(m[1], m[2].trim().replace(/\s+/g, ' '));
}
/** 读取 CSS 变量；值为 var(--x) 别名时解析一层，并做空白归一 */
function varOf(name: string): string | undefined {
  const raw = cssVars.get(name);
  if (raw === undefined) return undefined;
  const alias = raw.match(/^var\((--[\w-]+)\)$/);
  return alias ? varOf(alias[1]) : raw;
}
assertColor('--radius-sm ↔ borderRadiusSM', varOf('--radius-sm'), String(t.borderRadiusSM) + 'px');
assertColor('--radius-md ↔ borderRadiusLG', varOf('--radius-md'), String(t.borderRadiusLG) + 'px');
assertColor('--border-color ↔ colorSplit', varOf('--border-color'), String(t.colorSplit));
assertColor('--shadow-sm ↔ boxShadowTertiary', varOf('--shadow-sm'), String(t.boxShadowTertiary));
assertColor('--shadow-md ↔ boxShadowSecondary', varOf('--shadow-md'), String(t.boxShadowSecondary));
assertColor('--shadow-lg ↔ boxShadow', varOf('--shadow-lg'), String(t.boxShadow));
assert(
  '--font-family-mono ↔ fontFamilyCode',
  varOf('--font-family-mono'),
  String(t.fontFamilyCode).replace(/\s+/g, ' '),
);

// 旧变量必须已删除
for (const legacy of ['--space-page', '--radius-card']) {
  assert(`旧变量 ${legacy} 已删除`, cssVars.has(legacy), false);
}

console.log('');
if (failures > 0) {
  console.log(`共 ${failures} 项失败`);
  process.exit(1);
}
console.log('全部断言通过');
