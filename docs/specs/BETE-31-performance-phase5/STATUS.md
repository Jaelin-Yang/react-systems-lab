# BETE-31-performance-phase5 STATUS

```text
state: in_progress
branch: feat/perf-phase5 → PR（待开）
done: T21 — 首屏 chunk 检查（零依赖 scripts/chunk-report.mjs 体积表）+ 分包断言 tests/app/code-splitting.test.mjs + 报告 docs/performance-report.md 起稿；按裁定 1 不加 manualChunks；check.sh 全绿 250/250（248 基线 +2）
done: T22 — Profiler 测量驱动的渲染优化：memo(StatCard) 24→4、memo(RecentActivityCard)+useCallback onToggle 6→1（内联箭头击穿成对实测 6→6）；memo(DashboardView) 真实迁移 0 bailout 已测不做；Context 扩散识别（零 createContext，库 Provider 恒定引用）；测试 tests/integration/renderOptimization.test.mjs（5 例，只断言 render 次数）；报告 T22 节（成对数据/已测不做/dev-prod 差异）录入；check.sh 全绿 255/255（250 +5）
next: T23 滚动/筛选/空数据三态核验 vs BETE-28；useDeferredValue 先测后改或「已测无收益」记录
```
