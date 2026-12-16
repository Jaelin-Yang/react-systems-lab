# BETE-31-performance-phase5 STATUS

```text
state: in_progress
branch: feat/perf-phase5 → PR（待开）
done: T21 — 首屏 chunk 检查（零依赖 scripts/chunk-report.mjs 体积表）+ 分包断言 tests/app/code-splitting.test.mjs + 报告 docs/performance-report.md 起稿；按裁定 1 不加 manualChunks；check.sh 全绿 250/250（248 基线 +2）
done: T22 — Profiler 测量驱动的渲染优化：memo(StatCard) 24→4、memo(RecentActivityCard)+useCallback onToggle 6→1（内联箭头击穿成对实测 6→6）；memo(DashboardView) 真实迁移 0 bailout 已测不做；Context 扩散识别（零 createContext，库 Provider 恒定引用）；测试 tests/integration/renderOptimization.test.mjs（5 例，只断言 render 次数）；报告 T22 节（成对数据/已测不做/dev-prod 差异）录入；check.sh 全绿 255/255（250 +5）
done: T23 — 三态核验（滚动/筛选/空数据沿用 BETE-28 锚点全绿）+ 筛选链路先测后改：useDeferredValue 架构判定不适用（服务端过滤，零客户端 O(n)，源码断言固化）；成对实测 memo(VirtualProductList) 键击 11 行/键→0 行（dev 采样 ~0.2–9.6ms→~0.007ms），按实测收益在源码应用 memo 边界（命名导出留对照）；测试 tests/integration/filterOptimization.test.mjs（3 例，只断言行数）；报告 T23 节录入；check.sh 全绿 258/258（255 +3）；commit e93cc06
done: T24 — rollup-plugin-visualizer@7.3.0 接入（ANALYZE=1 门控，默认构建零副作用；工具输出 docs/performance/rollup-visualizer.html 已提交）+ chunk 体积表（44 asset / 2647.66 kB，首屏 790.70 kB）+ entry 构成（antd 生态 667 / react-dom 524 / router 212 / axios 120 kB，renderedLength 口径）；重复依赖 13 组全为 dev 链或产物零重复（@babel/runtime 仅顶层进 dist）；polyfill 零（es2020 语法降级不注入）；echarts 动态加载与 ProductThumb lazy 口径复核未回退；4 项候选调整均按裁定 1 记收益/代价后不做；报告 T24 节录入
next: T25 终版汇总：环境/步骤/前后对照/波动与限制/未解决问题 + README v0.3.0 链接（AC-5）
```
