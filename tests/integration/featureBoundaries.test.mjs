/**
 * BETE-27 T13（AC-2）：feature 目录组织与依赖方向约定落地（真实执行，非文档承诺）。
 *  - 成文约定：docs/feature-boundaries.md 存在且含方向规则；
 *  - 单向依赖：公共层（components/api/hooks）零反向引用 features；
 *    feature 之间零互引（含相对路径逃逸到兄弟 feature）；
 *  - 循环依赖：对 src 下全部 .ts/.tsx 构建 import 图做环检测；
 *  - T13 归位：products/queries.ts 已 git mv 至 products/hooks/。
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const SRC = path.join(ROOT, 'src');

/** 递归收集 src 下全部 .ts/.tsx（排除 .d.ts）。 */
function collect(dir, out = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) collect(full, out);
    else if (/\.tsx?$/.test(entry.name) && !entry.name.endsWith('.d.ts')) out.push(full);
  }
  return out;
}

const files = collect(SRC);
const fileSet = new Set(files);

/** 提取静态/动态/再导出 import 的模块标识符（同 isolation.test.mjs 手法）。 */
function extractSpecifiers(source) {
  const specs = [];
  const re = /(?:from\s+|import\s*\(\s*|import\s+)['"]([^'"]+)['"]/g;
  let match;
  while ((match = re.exec(source)) !== null) specs.push(match[1]);
  return specs;
}

/** 标识符收敛到 src 内真实文件（@/ 别名与相对路径；包导入返回 null）。 */
function resolveSpecifier(spec, fromFile) {
  let base;
  if (spec.startsWith('@/')) base = path.join(SRC, spec.slice(2));
  else if (spec.startsWith('.')) base = path.resolve(path.dirname(fromFile), spec);
  else return null;
  for (const candidate of [
    base,
    `${base}.ts`,
    `${base}.tsx`,
    path.join(base, 'index.ts'),
    path.join(base, 'index.tsx'),
  ]) {
    if (fileSet.has(candidate)) return candidate;
  }
  return null;
}

/** 构建 import 有向图：file → 已解析的 src 内依赖（丢弃包与样式等非 ts 目标）。 */
function buildGraph() {
  const graph = new Map();
  for (const file of files) {
    const source = readFileSync(file, 'utf8');
    const deps = [];
    for (const spec of extractSpecifiers(source)) {
      const resolved = resolveSpecifier(spec, file);
      if (resolved !== null && resolved !== file) deps.push(resolved);
    }
    graph.set(file, deps);
  }
  return graph;
}

/** 相对 src 的规范路径 → 顶层目录（components / features / api …）。 */
function topLayer(file) {
  return path.relative(SRC, file).split(path.sep)[0];
}

/** 目标文件若在 features 树内，返回其 feature 名；否则 null。 */
function featureOf(file) {
  const rel = path.relative(SRC, file);
  const parts = rel.split(path.sep);
  return parts[0] === 'features' && parts.length > 1 ? parts[1] : null;
}

test('T13 归位：products/queries.ts 在 hooks 桶内（git mv 落地）', () => {
  const moved = path.join(SRC, 'features', 'products', 'hooks', 'queries.ts');
  assert.ok(fileSet.has(moved), 'src/features/products/hooks/queries.ts 应存在（T13 渐进式归位）');
  const legacy = path.join(SRC, 'features', 'products', 'queries.ts');
  assert.ok(!fileSet.has(legacy), '旧位置 src/features/products/queries.ts 不应残留');
});

test('依赖方向约定成文：docs/feature-boundaries.md 含单向规则与环检测说明', () => {
  const doc = readFileSync(path.join(ROOT, 'docs/feature-boundaries.md'), 'utf8');
  assert.ok(doc.includes('features/<name>'), '应写明 feature 目录');
  assert.ok(doc.includes('src/components/'), '应写明公共组件层方向');
  assert.ok(doc.includes('循环依赖'), '应写明循环依赖检查');
  assert.ok(doc.includes('featureBoundaries.test.mjs'), '应指向真实执行的检查测试');
});

test('依赖方向：公共层（components/api/hooks）零反向 import features', () => {
  const graph = buildGraph();
  const violations = [];
  for (const file of files) {
    const layer = topLayer(file);
    if (!['components', 'api', 'hooks'].includes(layer)) continue;
    for (const dep of graph.get(file) ?? []) {
      if (featureOf(dep) !== null) {
        violations.push(`${path.relative(SRC, file)} → ${path.relative(SRC, dep)}`);
      }
    }
    // 兜底：即使目标解析不到（笔误路径），字面量也不应指向 features。
    for (const spec of extractSpecifiers(readFileSync(file, 'utf8'))) {
      if (spec.startsWith('@/features/')) {
        violations.push(`${path.relative(SRC, file)} → ${spec}（字面量）`);
      }
    }
  }
  assert.deepEqual(violations, [], `公共层禁止反向依赖 features：\n${violations.join('\n')}`);
});

test('依赖方向：feature 之间零互引（含相对路径逃逸）', () => {
  const graph = buildGraph();
  const violations = [];
  for (const file of files) {
    const own = featureOf(file);
    if (own === null) continue;
    for (const dep of graph.get(file) ?? []) {
      const other = featureOf(dep);
      if (other !== null && other !== own) {
        violations.push(
          `${path.relative(SRC, file)} → ${path.relative(SRC, dep)}（跨 feature：${own} → ${other}）`,
        );
      }
    }
    for (const spec of extractSpecifiers(readFileSync(file, 'utf8'))) {
      if (spec.startsWith('@/features/')) {
        const target = spec.slice('@/features/'.length).split('/')[0];
        if (target !== own) {
          violations.push(`${path.relative(SRC, file)} → ${spec}（跨 feature 字面量）`);
        }
      }
    }
  }
  assert.deepEqual(violations, [], `feature 之间禁止互相 import：\n${violations.join('\n')}`);
});

test('循环依赖：src import 图零环（真实扫描执行）', () => {
  const graph = buildGraph();
  const WHITE = 0;
  const GRAY = 1;
  const BLACK = 2;
  const color = new Map(files.map((file) => [file, WHITE]));
  const stack = [];
  let cycle = null;

  function dfs(node) {
    if (cycle !== null) return;
    color.set(node, GRAY);
    stack.push(node);
    for (const dep of graph.get(node) ?? []) {
      const state = color.get(dep);
      if (state === GRAY) {
        cycle = [...stack.slice(stack.indexOf(dep)), dep];
        return;
      }
      if (state === WHITE) {
        dfs(dep);
        if (cycle !== null) return;
      }
    }
    stack.pop();
    color.set(node, BLACK);
  }

  for (const file of files) {
    if (color.get(file) === WHITE) dfs(file);
  }

  if (cycle !== null) {
    assert.fail(`发现循环依赖：\n${cycle.map((f) => path.relative(ROOT, f)).join('\n  ↓ ')}`);
  }
  assert.ok(files.length > 0, '应至少扫描到一个源码文件');
});
