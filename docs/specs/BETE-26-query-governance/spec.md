# BETE-26-query-governance — T09–T11 取消竞态 + TanStack Query + 请求治理实验（Spec）

> L3 任务级规格。权威顺序：L1 `PROJECT_PLAN.md` §14 > 本文 > issue 评论区裁定。
> 本文件与代码同 PR 更新；评论区只放裁定的**一行结论**，细则回写本文。

## 背景

- 请求层三件套已合入 main（BETE-25 / PR #12）：MSW 基础设施 + 统一 Axios Client + 拦截器，173/173 测试。
- 页面 UI 仍使用占位数据（BETE-23）；页面数据链路正式接线属 T17–T20，本任务不动页面。
- 本任务 = PROJECT_PLAN §14 顺序第 8 步 **T09–T11 批次**，合并为一个 issue、一条流水线、分阶段小提交。
- 设计依据：PROJECT_PLAN §T09/T10/T11 验收 + CLAUDE.md 协作规则（Mock 必须走 MSW HTTP；不混淆 TanStack Query 与 Zustand 职责）。

## 目标

1. **T09 取消与竞态**：AbortSignal 贯穿请求链路，取消与业务错误严格分型，过期响应不覆盖最新结果。
2. **T10 TanStack Query**：QueryClient 默认策略、Query Key 组织约定、service + query hooks 数据层（列表/详情/增删改）。
3. **T11 治理实验**：Playground 内请求治理实验模块，并发/去重/重试/失败分类/耗时五类指标可展示、可重置。

## 范围

- **T09**：Client 支持 `signal`（AbortSignal）；`cancel` 独立错误类型（ApiError 六类中的 cancel 归类，不呈现为普通业务失败）；搜索类请求"新输入取消旧请求"的机制（hook/工具级）+ 单测；组件卸载与请求生命周期关系的说明（代码注释或 docs）。
- **T10**：安装 `@tanstack/react-query`（本任务唯一允许新增依赖）；QueryClient 显式配置 `staleTime`/`gcTime`/`retry` 并注明取舍；Query Key 组织约定成文；新增 MSW 端点（列表/详情/增删改）；service 层 + query hooks：列表/详情 `useQuery`、增删改 `useMutation`、`invalidateQueries` 精准失效。
- **T11**：Playground 请求治理实验（基于 UI-07 既有实验工作区模板）：并发请求展示、请求去重/缓存命中展示、重试与退避展示、失败分类展示、请求耗时统计；实验可重置、可重复运行；docs 解释实现原理与边界。
- 每阶段原子提交 + `bash scripts/check.sh` 全绿 + 覆盖重写 `STATUS.md`。

**非范围**：

- 页面占位数据切换到 Query 链路（T17–T20）；不改 BETE-23 页面行为。
- Providers 封装（T12）；Zustand/全局客户端状态（T14）。
- 登录流程 UI；真实 Token。
- 除 `@tanstack/react-query` 外不新增依赖；不改 L2 设计规范。

## 验收标准（AC）

- [ ] AC-1 T09 机制：AbortSignal 贯穿统一 Client；取消归类为 `cancel` 错误类型，断言其不与业务/HTTP 错误混淆；单测覆盖。
- [ ] AC-2 竞态：快速连续触发同类请求时旧请求被取消，最终结果为最新一次（机制级测试；配合 MSW 延迟端点可在 Network 观察取消）。
- [ ] AC-3 QueryClient：`staleTime`/`gcTime`/`retry` 默认策略显式配置并注明理由；Query Key 组织约定有文档（`docs/` 或代码注释入口）。
- [ ] AC-4 hooks：列表/详情走 `useQuery`，增删改走 `useMutation`，写操作后 `invalidateQueries` 精准失效；CRUD 后数据一致有测试。
- [ ] AC-5 Key 语义：搜索/分页/筛选参数进入 Query Key，不同参数不串缓存（测试断言不同 key 命中不同数据）。
- [ ] AC-6 治理实验：并发、去重/缓存命中、重试退避、失败分类、耗时统计五类指标均可展示；实验可重置、重复运行结果稳定。
- [ ] AC-7 概念边界：文档明确区分缓存、去重、并发限制三者；每项指标来源可追溯；不将三者混为一谈。
- [ ] AC-8 门禁：`bash scripts/check.sh` 全绿（lint/typecheck/test/build/prettier/!important）附真实输出；既有 173 项测试不破坏。
- [ ] AC-9 隔离：页面占位数据不动；`src/features/` 零命中直接 import mock 数据文件（沿用 BETE-23 AC-6）。

## 裁定（Rulings，评论区结论回写此处）

1. **T10 接入层级（终裁，tech-lead 2026-12-15）**：维持初裁 —— T10 交付 service + query hooks + 新 MSW 端点，**页面接线留 T17–T20**（与 BETE-23 非范围一致）；AC-4/AC-5 以 hooks 层测试断言为准，不提前切页面。
2. **T09 可观察性（终裁，tech-lead 2026-12-15）**：维持初裁 —— Network 观察依赖 MSW 延迟端点 + 机制级测试，不为此提前改页面 UI。
3. **retry 与 401 latch 叠加（终裁，tech-lead 2026-12-15）**：维持初裁 —— Query `retry` 不重试认证类失败（401，沿用拦截器闩锁语义），避免重试放大并发 401；细则在 T10 提交中落测试。

## 提交节奏

1. `feat(T09): 请求取消与竞态 — AbortSignal + cancel 错误分类 + 竞态测试`
2. `feat(T10): TanStack Query — QueryClient 策略 + Key 约定 + service/query hooks + MSW 端点`
3. `feat(T11): Playground 请求治理实验 — 并发/去重/重试/失败分类/耗时`
4. `docs` 收尾（约定文档 + 实验原理边界）

每完成一个提交覆盖重写 `STATUS.md` 并推送一行进度评论（以接力块结尾）。

## 依赖与风险

- 前置：main @ PR #14 后状态（请求层 + 接力块防线就位）。
- 新依赖：`@tanstack/react-query`（dev 在 T10 首个提交声明并说明理由）。
- 风险：Query retry 与拦截器 401 latch 的行为叠加（裁定 3）；治理实验指标采集的侵入性（走 hooks/interceptor 观测点，不污染 Client 主路径）；MSW 端点与占位数据页面互不干扰。
