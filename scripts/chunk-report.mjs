#!/usr/bin/env node
/**
 * 零依赖 chunk 体积表（BETE-31 裁定 2：由 dist/assets 文件清单产出，不引额外工具）。
 *
 * 用法：
 *   npm run build && node scripts/chunk-report.mjs [--dir dist]
 *
 * 输出（stdout，Markdown）：
 *   1. 首屏资产表 —— dist/index.html 静态引用的 js/css（entry / runtime / css）；
 *   2. 全量 assets 表 —— dist/assets 下全部文件，raw + gzip 体积，按大小降序。
 *
 * 复现步骤（性能报告统一口径）：
 *   npm run build && node scripts/chunk-report.mjs > /tmp/chunk-report.md
 */
import { readdirSync, readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { join, resolve } from 'node:path';
// .mjs 无 eslint host globals（仓库惯例）：显式导入 process / console
import process from 'node:process';
import console from 'node:console';

const args = process.argv.slice(2);
const dirFlag = args.indexOf('--dir');
const distDir = resolve(dirFlag >= 0 ? args[dirFlag + 1] : 'dist');

function kb(bytes) {
  return `${(bytes / 1024).toFixed(2)} kB`;
}

function gzipOf(buffer) {
  return gzipSync(buffer, { level: 9 }).byteLength;
}

/** 从 index.html 提取首屏静态引用的 asset 路径（src=/ href=/ modulepreload） */
function firstScreenRefs(html) {
  const refs = new Set();
  const re = /(?:src|href)="(\/assets\/[^"]+\.(?:js|css))"/g;
  let m;
  while ((m = re.exec(html)) !== null) refs.add(m[1]);
  return [...refs].sort();
}

const indexPath = join(distDir, 'index.html');
let html;
try {
  html = readFileSync(indexPath, 'utf8');
} catch {
  console.error(`chunk-report: 找不到 ${indexPath}，先运行 npm run build`);
  process.exit(1);
}

const firstScreen = firstScreenRefs(html);
const assetsDir = join(distDir, 'assets');
const files = readdirSync(assetsDir)
  .map((name) => {
    const buf = readFileSync(join(assetsDir, name));
    return { name, raw: buf.byteLength, gzip: gzipOf(buf) };
  })
  .sort((a, b) => b.raw - a.raw);

const firstScreenNames = new Set(firstScreen.map((p) => p.replace('/assets/', '')));

const lines = [];
lines.push(`# chunk 体积表 —— ${distDir}`);
lines.push('');
lines.push('## 首屏（dist/index.html 静态引用）');
lines.push('');
lines.push('| 资产 | raw | gzip |');
lines.push('| --- | ---: | ---: |');
for (const ref of firstScreen) {
  const name = ref.replace('/assets/', '');
  const hit = files.find((f) => f.name === name);
  if (hit) lines.push(`| \`${name}\` | ${kb(hit.raw)} | ${kb(hit.gzip)} |`);
}
const firstTotal = firstScreen
  .map((p) => files.find((f) => f.name === p.replace('/assets/', '')))
  .filter(Boolean)
  .reduce((s, f) => s + f.raw, 0);
lines.push(`| **合计** | **${kb(firstTotal)}** | — |`);
lines.push('');
lines.push('## 全量 assets（按 raw 降序）');
lines.push('');
lines.push('| 文件 | raw | gzip | 首屏 |');
lines.push('| --- | ---: | ---: | :---: |');
for (const f of files) {
  lines.push(
    `| \`${f.name}\` | ${kb(f.raw)} | ${kb(f.gzip)} | ${firstScreenNames.has(f.name) ? '✅' : ''} |`,
  );
}
lines.push('');

console.log(lines.join('\n'));

// 统计摘要走 stderr，方便管道重定向只拿表
const totalRaw = files.reduce((s, f) => s + f.raw, 0);
console.error(
  `chunk-report: ${files.length} 个 asset，合计 ${kb(totalRaw)}；首屏 ${firstScreen.length} 个引用，合计 ${kb(firstTotal)}`,
);
