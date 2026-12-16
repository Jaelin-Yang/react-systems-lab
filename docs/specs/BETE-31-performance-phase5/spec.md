# BETE-31-performance-phase5 — Phase 5 性能优化与真实测量（T21–T25）Spec

> L3 任务级规格。权威顺序：L1 `PROJECT_PLAN.md` §14 > L2 `docs/ui-design-spec.md` > 本文 > 评论区裁定。
> 本文件与代码同 PR 更新；评论区只放裁定的**一行结论**，细则回写本文。

## 背景

- 前四阶段全部合入 main：BETE-27/28/29/30（PR #17–#23），main @ `a079977`，测试 **248/248**。
- L1 §14 对本批次的总原则：**「T21–T25 性能优化 — 保持原任务；优化不得破坏已验收的 UI」**。
- 现状盘点（2026-12-16，开单时实测）：
  - **T21 大半已在位**：`src/app/router/index.tsx` 全部 7 条路由已是 `React.lazy` + `Suspense` + `RouteFallback`（T05 建立，注释明言「T21 在此之上完善」）；ECharts 已按裁定独立 chunk（BETE-28）。**未做**：首屏依赖检查、vendor/大依赖分包策略、构建前后对比记录。
  - **T22 未开始**：`React.memo/useMemo/useCallback` 已散在 9 个文件（多为实现时顺手写），但**无任何 Profiler 测量记录**、无重复渲染场景构造、无优化前后对比；`useDeferredValue` 零使用；Context 更新扩散未分析。
  - **T23 大头已交付**：BETE-28 裁定 2/3 已完成 TanStack Virtual 迁移、5,000+ 确定性 Mock、普通/虚拟双模式对比与测量方法成文（UI-06）。**未做**：筛选/排序计算的 `deferred value` 类优化（L1 T23 明列）、滚动/筛选/空态的系统性核验。
  - **T24 未开始**：`vite.config.ts` 无 `manualChunks`/分析插件；构建分析工具未装（L1 允许「按需安装」）；chunk 体积无记录；重复依赖/polyfill 未查。
  - **T25 未开始**：README 规划了 `v0.3.0 — Performance lab：性能实验和报告`，尚无报告文档。
- 已知 backlog 顺带项（散落多批次，本批收口候选，见裁定 5）：`.npmrc`（`legacy-peer-deps=true`，因 `eslint-plugin-jsx-a11y@6` peer 只盖到 eslint ^9 而本仓库 eslint 10）、README 本地运行说明核对。

## 目标

1. **T21**：在既有 lazy 路由之上完成首屏 chunk 检查与必要的分包调整，产出构建前后对比记录。
2. **T22**：用 React Profiler 构造真实重复渲染场景，以测量数据驱动 memo/useMemo/useCallback 的取舍，记录开发/生产模式测量差异。
3. **T23**：核验既有虚拟列表验收态，对筛选/排序链路做 deferred value 等优化（有测量依据才做）。
4. **T24**：接入构建分析工具，审查 chunk 体积、大依赖加载策略、重复依赖；每项优化说明收益与代价。
5. **T25**：产出可复现的性能报告（环境/工具/步骤/前后数据/波动与限制/未解决问题）。

## 范围

- **T21**：检查首屏 chunk 构成（ShellLayout、vendor 大依赖如 antd/react/echarts 是否进首屏）；必要时在 `vite.config.ts` 落分包策略（如 antd 单独 vendor chunk、echarts 保持动态 import 不回退）；路由切换 `RouteFallback` 行为核验；**构建前后对比记录**（chunk 列表 + 体积表，入 T24/T25 报告）。
- **T22**：选取 1–2 个真实页面构造可复现的重复渲染场景（如 Dashboard 高频状态更新、列表滚动行更新），用 React Profiler（`react-dom/profiler` 或 DevTools）记录；对测量出的热点**逐项**演示 `React.memo`/`useMemo`/`useCallback` 的收益与代价；识别一处 Context 更新扩散并处置或记录；写明开发模式与生产模式测量差异；**无测量收益的 memo 化一律不做**。
- **T23**：核验滚动/筛选/空数据三态（BETE-28 验收锚不回归）；筛选/输入链路按需引入 `useDeferredValue`（或等价机制），**先测后改**，无收益则记录「已测无收益」；对比结论沿用既有测量方法，补数据量/设备/浏览器条件。
- **T24**：按需安装构建分析工具（候选见裁定 2）；产出 chunk 体积分析记录；核查重复依赖与不必要 polyfill；图表等重依赖加载策略复核（已有动态 import，确认未回退）；图片尺寸与加载策略核查（`ProductThumb` 懒加载/占位已验收，确认口径）。
- **T25**：新建性能报告文档（落点见裁定 3），至少含：测试设备与浏览器、Node/依赖/构建环境、测试页面与数据规模、测量工具与步骤、优化前后真实结果、数据波动与限制、尚未解决的问题。
- 顺带项按裁定 5 处置（`.npmrc` / README 本地运行核对）。
- 每阶段原子提交 + `bash scripts/check.sh` 全绿 + 覆盖重写 `STATUS.md` + 一行进度评论（接力块结尾）。

**非范围**：

- 已验收 UI 的视觉与交互改动（L1 §14 硬约束；优化只许动实现与构建配置）。
- 真实线上性能声称（L1：不声称没有实际验证的线上收益）。
- 为追求极小 bundle 破坏可维护性（L1 T24 明令）。
- Phase 6 测试任务（T26+）与 T22 之外的组件重构。
- 除裁定白名单外不新增依赖；不改 L1/L2。

## 验收标准（AC）

- [ ] AC-1 T21：生产构建产物可观察到路由级分包（7 个页面 chunk + 首屏不含页面代码与 echarts）；路由切换加载状态正常（有断言或实测记录）；有构建前后 chunk 对比记录。
- [ ] AC-2 T22：每项 memo 类优化都有「问题场景 → Profiler 测量 → 优化 → 复测」的成对数据；无收益项有「已测不做」记录；说明开发/生产模式测量差异；Context 扩散至少识别一处并处置或记录。
- [ ] AC-3 T23：滚动/筛选/空数据三态核验通过且不回归 BETE-28 验收态；筛选链路优化（或「已测无收益」结论）有测量依据；对比记录注明数据量、设备、浏览器条件。
- [ ] AC-4 T24：提交构建分析记录（工具输出 + chunk 体积表）；每项优化/调整说明收益与代价；重复依赖与 polyfill 检查有结论。
- [ ] AC-5 T25：性能报告文档落地且数据可复现（环境、步骤、前后对照齐全）；包含波动与限制说明；不把单次测量当普遍结论。
- [ ] AC-6 门禁：`bash scripts/check.sh` 全绿附真实输出；既有 248 项只增不破（基线 main @ `a079977`）；五页浏览器行为无回归（优化不得破坏已验收 UI）。

## 裁定（Rulings，评论区结论回写此处）

> 5 个候选问题由编排者开单时列出，待 tech-lead 终裁后回写本节；评论区不再作为权威源。

1. **T21 范围收窄**：lazy 路由已在位，T21 不重复实现，范围收窄为「首屏 chunk 检查 + 必要分包策略 + 前后对比记录」。候选：仅记录现状并只对确有收益者动手（默认），或主动加 `manualChunks` 拆 antd vendor。
2. **T24 分析工具白名单**：候选 `rollup-plugin-visualizer`（Vite 生态标准、按需安装）vs `vite build --sourcemap` + 脚本解析 vs 不装工具只用 `dist/assets` 文件表。白名单终值待裁（原则上只允许 1 个工具依赖）。
3. **T25 报告落点**：候选 `docs/performance-report.md`（进 docs 体系、README 可链）vs `docs/specs/BETE-31-*/report.md`（随任务归档）vs `PERFORMANCE.md` 仓库根（曝光高）。
4. **T22 场景落点**：Profiler 场景需要可复现入口 —— 候选：测试内 Profiler 包裹（可断言、进 CI）vs Playground 页手工演示（可视但不进 CI）vs 两者结合（测试断言 + Playground 演示）。
5. **顺带 backlog 收口**：`.npmrc` 移除需先验证 `npm install` 在无 `legacy-peer-deps` 下可过（jsx-a11y peer 未盖 eslint 10）——候选：a) 试移除，失败则改用 `overrides` 钉 peer 或保留并注释说明；b) 本批不动，留独立单。README「本地运行」核对（是否需补代理/`legacy-peer-deps` 说明）随裁定一并定。

## 提交节奏

1. `feat(T21): 首屏 chunk 检查与分包策略 + 前后对比记录`
2. `feat(T22): Profiler 测量驱动的渲染优化（含不优化记录）`
3. `feat(T23): 筛选链路 deferred 优化（或已测无收益记录）+ 三态核验`
4. `feat(T24): 构建分析接入与 chunk 审查记录`
5. `docs(T25): 性能报告落地`（含顺带项处置如有）

每完成一个提交覆盖重写 `STATUS.md` 并推送一行进度评论（以接力块结尾）。

## 依赖与风险

- 前置：main @ `a079977`（PR #21/#22/#23 已合，248/248）。
- 新依赖（白名单**候选**，待裁定 2 终裁）：构建分析工具 ≤1 个；`useDeferredValue` 为 React 内置无新依赖。
- 风险：
  - 分包/分chunk 改动易引发路由加载行为回归（AC-1 + 五页实测 + 既有 lazy 测试兜底）。
  - Profiler/优化类工作产出多为「记录」而非代码，**防文档注水**：每条数据须附可复现步骤（L1 T25）。
  - 测量受机器状态影响波动大：单次测量不得写成结论，须注明波动范围（AC-5）。
  - `.npmrc` 若移除导致 install 失败会阻塞后续所有批次 —— 处置顺序放在批次最后或独立提交，失败可独立回滚。
  - **勿并发跑 `check.sh` / `npm test`**（同目录并行 flaky，已多次复现）。
