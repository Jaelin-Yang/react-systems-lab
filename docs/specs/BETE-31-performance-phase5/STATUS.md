# BETE-31-performance-phase5 STATUS

```text
state: in_progress
branch: feat/perf-phase5 → PR（待开）
done: T21 — 首屏 chunk 检查（零依赖 scripts/chunk-report.mjs 体积表）+ 分包断言 tests/app/code-splitting.test.mjs（2 例）+ 报告 docs/performance-report.md 起稿；现状达标（7 页面 chunk 懒加载、echarts 不进首屏、before=after 配置零改动），按裁定 1 不加 manualChunks；check.sh 全绿 250/250（248 基线 +2）
next: T22 Profiler 测量驱动的渲染优化（测试只断言 render/commit 次数，耗时走手工测量入报告）
```
