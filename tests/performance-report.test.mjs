/**
 * BETE-31 AC-4 / AC-5 / AC-6：性能交付物与门禁覆盖。
 * 运行：npm test（node --test，Node 内置测试运行器，零新增依赖）。
 *
 * AC 覆盖分工：
 *  - AC-1 → tests/app/code-splitting.test.mjs（T21 AC-1①②）
 *  - AC-2 → tests/integration/renderOptimization.test.mjs（5 例）
 *  - AC-3 → tests/integration/filterOptimization.test.mjs（3 例）
 *  - AC-4 → 本文件：工具输出 + chunk 体积表 + 收益/代价 + 重复依赖/polyfill 结论
 *  - AC-5 → 本文件：报告落地且结构可复现（环境/步骤/前后对照/波动与限制）
 *  - AC-6 → 本文件：check.sh 门禁定义完整（全绿与否由实际运行 check.sh 验证）
 *
 * 断言口径：只断言交付物存在与结构（章节标记/门控/链接），不锁死体积数字——
 * 数字随构建哈希轮换，报告内表格才是数据源（AC-5 可复现步骤）。
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

function read(rel) {
  return readFileSync(join(root, rel), 'utf8');
}

// ── AC-4：构建分析记录（工具输出 + chunk 体积表缺一不可，裁定 2） ──────────

test('AC-4: visualizer 工具输出已提交（docs/performance/rollup-visualizer.html）', () => {
  const file = join(root, 'docs/performance/rollup-visualizer.html');
  assert.ok(
    existsSync(file),
    '缺 docs/performance/rollup-visualizer.html（裁定 2：工具输出缺一不可）',
  );
  const { size } = statSync(file);
  assert.ok(size > 100_000, `visualizer 输出过小（${size} B），应为自包含 treemap HTML`);
  const html = read('docs/performance/rollup-visualizer.html');
  assert.match(html, /BETE-31 T24/, 'visualizer title 应标注本批次来源');
  assert.match(html, /<\/html>/, '应为完整 HTML 文档');
  // 生成物不进 prettier 门禁（体积大且机器生成）
  assert.match(read('.prettierignore'), /rollup-visualizer\.html/);
});

test('AC-4: 分析工具按 ANALYZE=1 门控接入（默认构建零副作用）', () => {
  const config = read('vite.config.ts');
  assert.match(config, /from 'rollup-plugin-visualizer'/, '仅白名单工具 rollup-plugin-visualizer');
  assert.match(config, /process\.env\.ANALYZE/, 'visualizer 注册必须由 ANALYZE 门控');
  // 门控行为：无 ANALYZE 时插件数组不含 visualizer（源码断言，避免默认构建写产物）
  const gated = config.match(/process\.env\.ANALYZE\s*\?\s*\[([\s\S]*?)\]\s*:\s*\[\]/);
  assert.ok(gated, 'ANALYZE 三元门控结构被改动——请确认默认构建仍零副作用');
  assert.match(gated[1], /visualizer\(/);
  // 依赖进 devDependencies（白名单唯一新增工具）
  const pkg = JSON.parse(read('package.json'));
  assert.ok(pkg.devDependencies['rollup-plugin-visualizer'], '应为 devDependency');
});

test('AC-4: chunk 体积表有零依赖产出工具，报告录入工具输出与结论', () => {
  assert.ok(
    existsSync(join(root, 'scripts/chunk-report.mjs')),
    '裁定 2：chunk 体积表脚本（零依赖）',
  );
  const report = read('docs/performance-report.md');

  // 工具接入与体积表
  assert.match(report, /ANALYZE=1 npm run build/, 'visualizer 复现步骤');
  assert.match(report, /### chunk 体积表/, 'chunk 体积表章节');
  assert.match(report, /node scripts\/chunk-report\.mjs/, 'chunk 表复现命令');
  assert.match(report, /首屏合计/, '首屏构成数据');

  // 每项候选调整说明收益与代价
  assert.match(report, /每项候选调整：收益 \/ 代价/, 'AC-4 收益/代价章节');
  assert.match(report, /\*\*不做\*\*/, '候选调整须给出结论');

  // 重复依赖与 polyfill 检查有结论
  assert.match(report, /### 重复依赖检查/, '重复依赖章节');
  assert.match(report, /### polyfill 检查/, 'polyfill 章节');
  assert.match(report, /结论：\*\*无重复依赖进产物/, '重复依赖结论');
  assert.match(report, /结论：\*\*无不必要 polyfill/, 'polyfill 结论');
});

// ── AC-5：性能报告落地且数据可复现 ──────────────────────────────────────────

test('AC-5: 报告含环境、复现步骤、前后对照、波动与限制、未解决问题', () => {
  const report = read('docs/performance-report.md');

  // 环境（设备/浏览器/Node/数据规模口径）
  assert.match(report, /^## 环境/m, '环境章节');
  assert.match(report, /Node/, 'Node 版本');
  assert.match(report, /Chrome/, '浏览器版本');
  assert.match(report, /MSW/, '数据来源口径');

  // 每阶段复现步骤（T21–T25 至少各有入口）
  assert.match(report, /### 复现步骤/, '阶段复现步骤章节');
  assert.match(report, /### 复现入口（总表）/, 'T25 复现入口总表');
  assert.match(report, /### 前后对照总表/, '前后对照总表');
  assert.match(report, /成对数据/, 'AC-2 成对测量数据');

  // 波动与限制 + 单次测量不作普遍结论
  assert.match(report, /### 波动与限制/, '波动与限制章节');
  assert.match(
    report,
    /单次测量不作普遍结论|单机单次采样不作普遍结论/,
    'AC-5 口径：单次测量不下结论',
  );
  assert.match(report, /### 未解决问题/, '未解决问题章节');

  // 任务 spec 与状态可追溯
  assert.match(report, /BETE-31-performance-phase5\/spec\.md/, '链接任务 spec');
});

test('AC-5: README 已链报告（docs 文档区 + Roadmap v0.3.0）', () => {
  const readme = read('README.md');
  assert.match(readme, /\(\.\/docs\/performance-report\.md\)/, 'README 文档区链接报告');
  assert.match(
    readme,
    /v0\.3\.0.*performance-report\.md|v0\.3\.0[\s\S]{0,80}报告/,
    'Roadmap v0.3.0 链报告',
  );
});

// ── AC-6：门禁定义（全绿与否以实际运行 bash scripts/check.sh 为准） ────────

test('AC-6: check.sh 门禁覆盖 lint/typecheck/test/build/prettier 五步', () => {
  const gate = read('scripts/check.sh');
  for (const step of ['lint', 'typecheck', 'test', 'build', 'prettier']) {
    assert.match(
      gate,
      new RegExp(`npm run --silent ${step}|prettier --check`),
      `门禁缺 ${step} 步`,
    );
  }
  assert.match(gate, /!important/, '门禁含 !important 禁用检查');
  assert.match(gate, /check\.sh: ALL PASS/, '全绿标记（真实输出以此为准）');
  assert.match(gate, /exit 1/, '任一步失败必须非零退出');
});

test('AC-6: spec 记录基线 main @ a079977 / 248 测试（只增不破的对照源）', () => {
  const spec = read('docs/specs/BETE-31-performance-phase5/spec.md');
  assert.match(spec, /a079977/, '基线 commit');
  assert.match(spec, /248\/248/, '基线测试数');
  assert.match(spec, /既有 248 项只增不破/, 'AC-6 只增不破原文');
});
