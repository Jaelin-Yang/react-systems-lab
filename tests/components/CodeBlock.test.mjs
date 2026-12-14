/**
 * BETE-23 / UI-07 AC-8：CodeBlock 组件测试（spec §5.2 深色代码/日志面板）。
 *  - content 模式：标题 + 复制按钮 + pre 原文；
 *  - lines 模式：时间 + 级别前缀（语义色类，文字必现）+ 正文；
 *  - 空内容占位与 height 可配置；
 *  - 真实复制走 navigator.clipboard、深色面板规格（源码级，SSR 不带 CSS 规则）。
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { URL } from 'node:url';
import { createElement } from 'react';
import { renderToString } from '../helpers/render.mjs';
import CodeBlock from '@/components/CodeBlock/CodeBlock';

const LINES = [
  { time: '12:03:01.123', level: 'INFO', message: '发起请求 #1' },
  { time: '12:03:01.240', level: 'OK', message: '请求 #1 完成（117ms）' },
  { time: '12:03:01.241', level: 'ERROR', message: '请求 #2 失败（模拟 500）' },
  { time: '12:03:01.300', level: 'RETRY', message: '200ms 后重试' },
];

function renderBlock(props) {
  return renderToString(createElement(CodeBlock, props));
}

test('AC-8: content 模式 — 标题 + 代码原文 + 复制按钮 + 默认高度', () => {
  const html = renderBlock({ title: '原理说明', content: 'const a = 1;\nconst b = a + 1;' });
  assert.ok(html.includes('原理说明'), '标题缺失');
  assert.ok(html.includes('const a = 1;'), '代码原文缺失');
  assert.match(html, /<pre[^>]*>/, 'content 模式应渲染 pre');
  assert.ok(html.includes('复制'), '复制按钮缺失');
  assert.match(html, /style="height:260px"/, '默认高度应为 260px（spec §5.2 区间内）');
});

test('AC-8: lines 模式 — 时间 + 级别前缀 + 正文，级别语义色类', () => {
  const html = renderBlock({ title: '运行日志', lines: LINES, height: 280 });
  assert.ok(html.includes('12:03:01.123'), '时间戳缺失');
  assert.ok(html.includes('发起请求 #1'), '日志正文缺失');
  assert.ok(html.includes('模拟 500'), 'ERROR 正文缺失');
  assert.match(html, /class="level levelInfo"/, 'INFO 级别类缺失');
  assert.match(html, /class="level levelOk"/, 'OK 级别类缺失');
  assert.match(html, /class="level levelError"/, 'ERROR 级别类缺失');
  assert.match(html, /class="level levelRetry"/, 'RETRY 级别类缺失');
  // 级别以文字前缀呈现（不以颜色为唯一提示，spec §5.2）。
  assert.ok(html.includes('>INFO<') && html.includes('>RETRY<'), '级别文字前缀缺失');
  assert.match(html, /style="height:280px"/, 'height 应可配置');
});

test('AC-8: 空内容显示 emptyText，复制按钮禁用', () => {
  const html = renderBlock({ title: '运行日志', emptyText: '暂无日志', lines: [] });
  assert.ok(html.includes('暂无日志'), 'emptyText 缺失');
  const buttons = html.match(/<button[\s\S]*?<\/button>/g) ?? [];
  const copyBtn = buttons.find((button) => button.includes('复制'));
  assert.ok(copyBtn, '标题存在时应渲染复制按钮');
  assert.match(copyBtn, /disabled/, '空内容时复制按钮应禁用');
});

test('AC-8: 真实复制 navigator.clipboard + 深色面板规格（源码级）', () => {
  const source = readFileSync(
    new URL('../../src/components/CodeBlock/CodeBlock.tsx', import.meta.url),
    'utf8',
  );
  assert.ok(/navigator\.clipboard\s*\.writeText/.test(source), '复制应走真实剪贴板 API');
  assert.ok(source.includes("'已复制'"), '复制成功反馈文案缺失');

  const less = readFileSync(
    new URL('../../src/components/CodeBlock/CodeBlock.module.less', import.meta.url),
    'utf8',
  );
  assert.match(less, /background:\s*var\(--panel-bg\)/, '应为深色面板底（--panel-bg）');
  assert.match(less, /border-radius:\s*var\(--radius-md\)/, '圆角应为 8px token');
  assert.match(less, /font-family:\s*var\(--font-family-mono\)/, '等宽字体缺失');
  const line = less.match(/\.line\s*\{[^}]*\}/)?.[0] ?? '';
  assert.match(line, /font-size:\s*var\(--font-size-sm\)/, '行字号应为 13px（--font-size-sm）');
  assert.match(line, /line-height:\s*1\.6/, '行高应为 1.6（spec §5.2）');
});
