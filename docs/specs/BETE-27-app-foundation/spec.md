# BETE-27-app-foundation — T12–T16 架构收尾（Providers + 模块组织 + Zustand + 表单体系）Spec

> L3 任务级规格。权威顺序：L1 `PROJECT_PLAN.md` §14 > 本文 > issue 评论区裁定。
> 本文件与代码同 PR 更新；评论区只放裁定的**一行结论**，细则回写本文。

## 背景

- 请求层 + TanStack Query 已合入 main（BETE-25 / BETE-26，PR #12 / #15 / #16），main @ `6429a4e`，测试 197/197。
- 页面 UI 五页已由 BETE-23 落地（占位数据）；页面数据接线属 T17–T20，本任务不动页面行为。
- **T15 已由 BETE-22（UI-03 合并）完成**：`PageLoading` / `EmptyState` / `ErrorState` / `PageErrorBoundary` 四组件 + 单测 + 页面接入均在位 —— 本批次**不重复实现**，仅终验核验（AC-5）。
- 现状盘点（2026-12-15，开单时实测）：
  - **T12 半成品**：`main.tsx` 已有 ConfigProvider + RouterProvider + dev MSW 懒加载，但 **`QueryClientProvider` 尚未挂载**（T10 的 `features/products/queries.ts` hooks 已写、树上无人消费）；Provider 无统一封装、无启动失败报错。
  - **T13 半成品**：`src/features/` 五模块（dashboard/users/products/playground/settings）已有页面与组件共置，但无 hooks/types 细分、无 feature 依赖方向约定成文。
  - **T14 未开始**：无 `zustand` 依赖；侧栏折叠（`ShellLayout.tsx`）与设置偏好（`features/settings/prefs.ts`）各写各的 localStorage（UI-08 当时裁决「不引入 Zustand」，留给本任务）。
  - **T16 未开始**：无 `react-hook-form` / `zod`；`UserFormModal.tsx` 现用 antd Form + rules（UI-05 落地，校验规则完整）。
- 设计依据：PROJECT_PLAN §T12–T16 验收 + §14 任务整合表 + CLAUDE.md 协作规则（规则 13：不混淆 TanStack Query 与 Zustand 职责）。

## 目标

1. **T12 Providers**：统一封装 Router / QueryClient / AntD ConfigProvider / MSW 初始化，明确顺序与职责；`main.tsx` 只做组合；启动失败有清晰错误呈现。
2. **T13 feature 模块组织**：feature 内按页面/组件/hooks/types 组织；成文约定 feature 间依赖方向；无循环依赖。
3. **T14 Zustand**：主题/侧边栏/偏好等全局客户端状态，选择性持久化 + 存储损坏兜底；明确 store 与 TanStack Query 的职责边界。
4. **T16 表单体系**：React Hook Form + Zod；以新增/编辑用户表单为迁移范例：字段级校验、提交中状态、服务端错误提示、防重复提交；Zod schema 推导类型。

## 范围

- **T12**：`src/app/providers/`（或等价位置）封装各 Provider；QueryClient 挂载 T10 已建的 `src/api/queryClient.ts` 实例；MSW dev 初始化从 `main.tsx` 移入封装（`import.meta.env.DEV` + `VITE_ENABLE_MSW=false` 开关行为不变）；启动期异常的清晰报错（ErrorBoundary 或等价机制）；Provider 顺序与职责注释或 docs。
- **T13**：`src/features/<name>/` 内组织（**渐进式**：只移动明显该移的文件，不为分目录而分目录，不重写内容）；`docs/` 或代码注释成文约定依赖方向（features → api/components/hooks 单向；禁止 features 互相 import 页面；公共 components 不反向 import features）；循环依赖检查真实跑过。
- **T14**：新增 `zustand`；store 覆盖 theme / sidebar / prefs；`persist` 中间件选择性持久化 + JSON 损坏/类型错误回退默认值；迁移 ShellLayout 侧栏折叠与 settings prefs 的直接 localStorage 读写到 store（**行为等价**：即时生效、刷新恢复）；写明 Zustand vs Query 分工（呼应 CLAUDE.md 规则 13）。
- **T16**：新增 `react-hook-form` + `zod`；Zod schema + `zodResolver`；迁移 `UserFormModal` 到 RHF + Zod（校验行为对齐现规则：必填 / 邮箱格式 / 用户名唯一（排除自身）/ 备注 ≤200 字）；提交中禁用防重复、失败保留输入、错误定位到字段；schema 与表单类型一致（tsc 保证）；测试覆盖校验失败 / 服务端错误 / 提交成功路径。
- 每阶段原子提交 + `bash scripts/check.sh` 全绿 + 覆盖重写 `STATUS.md` + 一行进度评论（接力块结尾）。

**非范围**：

- 页面数据接线（T17–T20）；图表；真实登录 / Token。
- 改 UI 视觉与交互（BETE-23 已验收行为保持；表单迁移须行为等价）。
- 除 `zustand` / `react-hook-form` / `zod` 外不新增依赖；不改 L2 设计规范。
- T15 四组件重写（已完成）。

## 验收标准（AC）

- [x] AC-1 T12：`QueryClientProvider` 挂载（products query hooks 在树中可调用不抛错，有测试或等价断言）；`main.tsx` 仅组合；Provider 顺序与职责有注释/文档；启动失败有清晰错误呈现；dev MSW 开关行为不变。
- [x] AC-2 T13：feature 目录组织与依赖方向约定**成文**且落地；循环依赖检查命令真实执行无发现；`src/components/` 不反向 import `src/features/`（可 grep 断言）。
- [x] AC-3 T14：theme/sidebar/prefs store + 持久化；刷新后偏好恢复（theme 仅偏好值恢复，无视觉切换 — 裁定 4）；三键直接 localStorage 读写清零（裁定 2）；localStorage 损坏（非法 JSON / 类型错）回退默认值**有测试**；服务端数据零入 store（`src/api`、`features/*/queries.ts` 不写 store，可断言）；侧栏折叠与设置页行为与迁移前等价。
- [x] AC-4 T16：用户新增/编辑表单走 RHF + Zod；字段级校验与迁移前规则等价（必填/邮箱/唯一/200 字）；校验与产出均 trim 后进行，空白边界较迁移前更严格为预期方向（裁定 6）；提交中禁用防重复；失败保留输入且错误定位到字段；schema 与类型一致；测试覆盖校验失败、服务端错误、提交成功三路径。
- [x] AC-5 T15 核验：四状态组件 + 各自单测仍在位且通过（不重写、不删测试）。
- [x] AC-6 门禁：`bash scripts/check.sh` 全绿（lint/typecheck/test/build/prettier/!important）附真实输出；既有 197 项不破坏，新增测试数 > 0。
- [x] AC-7 隔离：五页行为与 BETE-23 验收一致（无回归）；`src/features/` 零命中直接 import mock 数据文件（沿用 BETE-23 AC-6）。

## 裁定（Rulings，评论区结论回写此处）

> 以下 4 个候选问题已由 tech-lead 于 2026-12-15 终裁（本批次开单后第一步），细则同步进相应章节；评论区不再作为权威源。

1. **T13 重组幅度 → 渐进式移动，移动必用 `git mv` 保历史**。只移动明显属于 hooks/types 桶的文件（例：`products/queries.ts` 归 hooks）；页面与组件已共置的 feature 不为分目录而分目录、不重写内容；依赖方向约定必须成文（`docs/` 或代码注释）并可 grep 断言。范围（T13 段）与 AC-2 不变。
2. **T14 迁移范围 → 本任务内迁移完毕，不留 T20**。ShellLayout 侧栏折叠 + settings prefs 三键（`rsl:sidebar-collapsed` / `rsl:theme-mode` / `rsl:table-density`）全部迁到 store。理由：T14 验收（刷新恢复、损坏兜底）必须以真实读写为对象，留到 T20 会形成双数据源且 AC-3 无法落地；L1 §14 中 T20 的「接入 Zustand」在本任务完成后退化为核验。迁移须行为等价（即时生效、刷新恢复），迁移后 `src/` 中对这三键的直接 localStorage 读写应为零。
3. **T16 迁移策略 → 整体替换，不留新旧双轨**。`UserFormModal` 内部实现全部改为 RHF + Zod（antd 仅作受控 UI 组件保留外观），删除 antd Form + rules 校验逻辑；以迁移前规则为行为锚（必填 / 邮箱格式 / 用户名唯一排除自身 / 备注 ≤200 字），提交中禁用防重复、失败保留输入、错误定位到字段。
4. **theme store 边界 → 只存偏好占位，不做切换实现**。L2 无暗色模式（深色仅侧栏/代码面板自定义 CSS，antd 保持浅色主题）；store 持久化 `themeMode: 'light' | 'system'`（沿用 `features/settings/prefs.ts` 现类型）并支持恢复，不实现暗色渲染切换；AC-3 的「偏好恢复」指值恢复，不含视觉变化。
5. **依赖白名单补录 → `@hookform/resolvers` 豁免入册**（终验 2026-12-15，reviewer minor）：issue 白名单原仅 zustand / react-hook-form / zod，但 T16 目标明写「Zod schema + `zodResolver`」，该包为其官方载体，dev 提交已声明理由。白名单以此回写为：`zustand`（T14）+ `react-hook-form` / `zod` / `@hookform/resolvers`（T16），后续不按违规依赖追究。
6. **T16 trim 行为锚**（终验，reviewer minor）：校验与提交产出均在 trim 后进行（`z.string().trim()`）。锚 = 主路径错误文案与迁移前 antd rules 逐字对齐；空白边界（纯空白用户名、尾随空格原样提交）较迁移前更严格为**预期方向**，记入 AC-4，防后续被当回归。
7. **侧栏「默认折叠」即时生效为预期改进**（终验，reviewer minor）：设置页开关经共享 store 即时作用于当前 Shell（迁移前仅写 localStorage、只影响新会话初始值），持久化与刷新恢复语义不变；方向更自洽，终验确认采纳。`prefsStore.ts` 中「影响新会话的初始状态」旧注释由 dev 同步更正（连带 nit：`ROLE_VALUES` 非空收窄消除 `as`，随该注释修正提交一并处理）。

## 提交节奏

1. `feat(T12): Providers 组合 — QueryClient 挂载 + Provider 封装与顺序`
2. `refactor(T13): feature 模块组织 — 目录规范 + 依赖方向约定`
3. `feat(T14): Zustand 全局状态 — theme/sidebar/prefs + 持久化兜底`
4. `feat(T16): 表单体系 — RHF + Zod 迁移用户表单`
5. `docs` 收尾（约定文档独立提交，如有）

每完成一个提交覆盖重写 `STATUS.md` 并推送一行进度评论（以接力块结尾）。

## 依赖与风险

- 前置：main @ PR #16（`6429a4e`）。
- 新依赖（裁定 5 起生效）：`zustand`（T14）、`react-hook-form` + `zod` + `@hookform/resolvers`（T16，zodResolver 官方载体），各自提交声明理由。
- 风险：
  - T16 迁移改变已验收表单的实现但必须行为等价（AC-4 以现规则为锚）。
  - T14 迁移 localStorage 若漏迁一处会形成双数据源（AC-3 行为等价 + grep 断言兜底）。
  - T13 移动文件可能破坏 `@/` 导入与测试引用（check.sh 兜底）。
  - **勿并发跑 `check.sh` / `npm test`**：同目录并行互抢 dist/端口/计时预算会 flaky（2026-12-15 已复现），与他人检查串行错峰。
