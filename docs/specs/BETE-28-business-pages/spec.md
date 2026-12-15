# BETE-28-business-pages — T17–T20 业务页面接线（Dashboard / 用户 CRUD / 商品虚拟列表 / 系统设置）Spec

> L3 任务级规格。权威顺序：L1 `PROJECT_PLAN.md` §14 > L2 `docs/ui-design-spec.md` > 本文 > 评论区裁定。
> 本文件与代码同 PR 更新；评论区只放裁定的**一行结论**，细则回写本文。

## 背景

- 基础设施批次已全部合入 main（BETE-25/26/27，PR #12/#15/#16/#17/#18），main @ `25f91fc`，测试 **218/218**：
  - 请求层三件套 + MSW + Axios Client + 拦截器（BETE-25）；
  - 取消竞态 + TanStack Query（service/query hooks + MSW 商品端点，BETE-26）；
  - Providers / feature 边界 / Zustand prefsStore / RHF+Zod 用户表单（BETE-27）。
- **五页 UI 已由 BETE-23 验收**（占位数据）；§14 第 8 步明确：T17–T20 = 把真实 Mock API 与业务逻辑接入已完成页面，**不重新设计页面**。
- 现状盘点（2026-12-16，开单时实测）：
  - **T17 未开始**：`DashboardPage/View` 直接 import `placeholderData`；`TrendChartCard` 是纯占位（无真实图表）；无 dashboard service / MSW 端点 / query hooks；`echarts` 未安装。
  - **T18 半成品**：`UserFormModal` 已是 RHF+Zod（BETE-27/T16）；但列表仍是 `placeholderData` 本地状态 CRUD，无 users service / MSW 端点 / query hooks。
  - **T19 半成品**：商品 service + query hooks + MSW 分页端点已在（`src/api/products.ts`、`features/products/hooks/queries.ts`、`mocks/handlers/products.ts`），但页面仍用 `placeholderData`；`VirtualProductList` 为**手写滚动实现**（BETE-23 验收），非 TanStack Virtual；mock 种子仅 24 条，不满足 L1「5,000 条以上」；`@tanstack/react-virtual` 未安装。
  - **T20 大部分完成**：三键（sidebar/theme/tableDensity）已迁 `prefsStore`（BETE-27 裁定 2），即时生效 + 刷新恢复 + 损坏兜底已有测试；但设置表单仍是 antd 受控组件直写 store，**未走 RHF + Zod**（L1 T20 要求）。
- 设计依据：PROJECT_PLAN §T17–T20 验收 + §14 整合表 + L2 §5.2 图表规范 / UI-04~06 / UI-08 + CLAUDE.md 规则 12（Mock 必须走 MSW HTTP）、13（Query 与 Zustand 职责不混淆）。

## 目标

1. **T17 Dashboard**：统计卡 / 趋势图 / 最近活动全部经 service + Query 获取；ECharts 真实趋势图（L2 §5.2 规范）；图表懒加载且失败不影响其他区域；Loading / Error / Empty 齐备。
2. **T18 用户管理 CRUD**：分页、搜索、筛选、排序接真实端点；增删改走 mutation + 精准失效；操作反馈明确；搜索分页不错数据。
3. **T19 商品管理与虚拟列表**：页面接真实端点；5,000+ 商品确定性 Mock；虚拟列表满足 L1 大数据量验收（滚动可用、DOM 受控、对比有测量方法）；图片懒加载与失败占位。
4. **T20 系统设置**：设置表单迁 RHF + Zod；变更即时生效、刷新恢复、异常存储兜底（核验已有能力）；主题仍为偏好占位（BETE-27 裁定 4 延续）。

## 范围

- **T17**：新增 `src/api/dashboard.ts`（stats / trend / activities 三类读取）+ MSW 端点与种子数据 + `dashboardKeys` + query hooks；`TrendChartCard` 接 ECharts（按 L2 §5.2：主系列 `#2563EB` 2px 实线 + blue-50→透明填充、网格 `#E5E7EB`、tooltip 白底 shadow、空态「暂无趋势数据」、7/30 天 Segmented 只重拉图表区）；载体为 `echarts` 直用（**裁定 1**：`echarts/core` 按需注册 + 图表模块内动态 `import` 成独立 chunk，不用 `echarts-for-react`）；图表组件 **lazy 加载**（路由/组件级），加载失败由局部 ErrorBoundary 兜底不拖垮统计卡与活动列表；页面删除 `placeholderData` 依赖。
- **T18**：新增 `src/api/users.ts`（列表 q/page/pageSize/role/status/sort + create/update/delete）+ MSW 端点与种子数据 + `userKeys` + query hooks（列表 `useQuery`、增删改 `useMutation` + 前缀失效，复用 BETE-26 约定）；`UsersPage` 从本地 state 切到 hooks；删除 `placeholderData` 依赖；`UserFormModal`（RHF+Zod）行为保持 BETE-27 AC-4 锚。
- **T19**：mock 商品数据扩到 **≥5,000 条**（运行时确定性生成，无随机源，沿用 `createProductSeed` 模式、保留前 24 条精选种子，**裁定 3**）；页面从 `placeholderData` 切到既有 query hooks；虚拟模式经既有列表端点 `page=1` + 大 `pageSize` 一次拉全量（**裁定 3**：不新增全量端点，MSW `MAX_PAGE_SIZE` 同步上调，相关夹取测试同步更新）；虚拟列表迁移 `@tanstack/react-virtual`（**裁定 2**，保持 UI-06 行为等价，迁移后删除手写窗口化逻辑）；普通/虚拟两模式对比保留（UI-06），性能测量方法与运行环境成文（docs 或注释）；图片懒加载 + 失败占位（`ProductThumb` 已有占位，接真实图源或按裁定处理无图场景）。
- **T20**：设置页表单（主题偏好 / 侧栏默认态 / 表格密度）迁 RHF + Zod —— 单一 `settingsPrefsSchema` + 单 `useForm`，改动即生效、无提交按钮（**裁定 4**，UI-08 已验收交互不变）；核验即时生效、刷新恢复、损坏兜底（BETE-27 已有测试，补页面级断言如有缺口）；「恢复默认」= `form.reset` + store 重置，行为保持。
- 每阶段原子提交 + `bash scripts/check.sh` 全绿 + 覆盖重写 `STATUS.md` + 一行进度评论（接力块结尾）。

**非范围**：

- 页面视觉与交互重设计（L2 为准；图表区由占位换真图为本任务应有之义）。
- 真实登录 / Token / 后端；Playground（UI-07）与治理实验不动。
- 路由级代码分割（T21）——本任务只做 T17 明确要求的**图表懒加载**，不做全路由 lazy 改造。
- 主题暗色渲染切换（BETE-27 裁定 4 延续：themeMode 仅偏好占位）。
- 除白名单（裁定 1）外不新增依赖；不改 L1/L2。

## 验收标准（AC）

- [ ] AC-1 T17 数据链路：统计卡 / 趋势 / 活动均经 service → HTTP（MSW）→ Query 获取，页面零 `placeholderData` import；缓存刷新行为可验证（invalidate / 重拉有测试或等价断言）。
- [ ] AC-2 T17 图表：ECharts 趋势图按 L2 §5.2 落地（颜色 / 网格 / tooltip / 7·30 天切换只重拉图表区）；空数据展示「暂无趋势数据」；图表加载失败不影响统计卡与活动列表（局部兜底有断言）；图表 chunk 懒加载可观察（构建产物或加载行为证据）。
- [ ] AC-3 T18 CRUD：完整增删改查流程可用（列表 / 详情字段与 MSW 端点一致）；搜索与分页参数整体进 Query Key，不同参数不串缓存；写操作后前缀失效、列表一致有测试；操作反馈明确（成功/失败可见）。
- [ ] AC-4 T19 大列表：Mock 商品 ≥5,000 条（确定性、可复现）；虚拟模式滚动可用、DOM 节点数明显受控（有测量断言或记录）；普通/虚拟对比入口与当前模式说明保留；性能对比有测量方法与运行环境说明（不编造比例）。
- [ ] AC-5 T20 设置：表单走 RHF + Zod；变更即时生效（含侧栏联动）、刷新后恢复、localStorage 损坏回退默认值（沿用 store 测试 + 页面级断言补缺）；「重置偏好」可用。
- [ ] AC-6 门禁：`bash scripts/check.sh` 全绿（lint/typecheck/test/build/prettier/!important）附真实输出；既有 218 项不破坏，新增测试数 > 0。
- [ ] AC-7 隔离：五页视觉与交互除数据源替换外与 BETE-23 验收一致（响应式断点、空/错/载态规范不回归）；`src/features/` 零命中直接 import `src/mocks/` 数据文件（沿用既有 grep 断言）；Query 与 Zustand 职责不混淆（服务端数据零入 store）。

## 裁定（Rulings，评论区结论回写此处）

> 4 个候选问题已由 tech-lead 于 2026-12-16 终裁并回写本节；细则同步进「范围」对应条目；评论区不再作为权威源。

1. **图表载体：`echarts` 直用，不引入 `echarts-for-react`（白名单终值：`echarts`）。** 自封装 `TrendChart` 组件：经 `echarts/core` 按需注册（LineChart / GridComponent / TooltipComponent / LegendComponent + CanvasRenderer），图表模块内动态 `import('echarts/core')` 形成独立 chunk —— 这就是 AC-2「图表 chunk 懒加载可观察」的实现路径。理由：① wrapper 只是薄封装，按需注册与懒加载用直用即可达成，反而多一个依赖及其 React peer 兼容性风险（本仓库 React 19）；② `echarts/core` 按需引入对 bundle 更可控（T24 构建分析前先留证据）。
2. **虚拟列表：迁移 `@tanstack/react-virtual`（白名单终值追加 `@tanstack/react-virtual`）。** 依据：权威顺序 L1 > L2 > 本文，L1 §2 技术表与 T19 明定「TanStack Virtual」；现手写实现虽过 BETE-23 验收，属占位阶段产物。迁移须保持 UI-06 行为等价：固定行高 56px、overscan≈5、sticky 表头与行同滚动容器同网格模板（横向同轨）、高度策略（`--virtual-h` + `min-height: 320px` 兜底）、模式切换滚动归零、移动端合并单元格。迁移后删除手写窗口化逻辑；AC-4 的 DOM 受控断言按新实现调整（断言「视口 ± 缓冲行数上限」，不写死旧选择器）。
3. **大数据 Mock：运行时确定性生成；接口沿用单一分页契约，不新增全量端点。**
   - 生成：扩展现有 `createProductSeed` 模式 —— 前 24 条保留现有精选种子（既有关键词测试锚点不破），其后按 index 派生的确定性公式填充至 **≥5,000 条**（无随机源、可复现）；不落固定 fixture 大文件（避免仓库体积与 diff 噪声）。测试内大数据用例分层，必要时缩减测试规模并注明（见「依赖与风险」）。
   - 接口：**不新增全量端点**（避免与 `ProductListParams` 双契约）。虚拟模式复用既有列表端点，以 `page=1` + 大 `pageSize`（常量，≥ 生成总量，MSW `MAX_PAGE_SIZE` 同步上调）一次拉全量；普通模式分页语义与 `MAX_PAGE_SIZE` 常规上限行为不变。Query Key 仍参数整体进 Key，虚拟/普通因 pageSize 不同自然分键、互不串缓存。既有断言 `MAX_PAGE_SIZE=100` 夹取的测试随本裁定同步更新并注明。
4. **T20 表单：单一 Zod schema + 单 `useForm`，保持「改动即生效」交互，不做整体提交。** 底线是不改 UI-08 已验收交互（无提交按钮）。形态：`settingsPrefsSchema`（themeMode / sidebarCollapsed / tableDensity）作为类型与校验的单一来源；字段变更经 `watch`（antd 控件 onChange → `setValue` + `trigger`）校验通过即写 `prefsStore`，即时生效语义与现状一致；「恢复默认」= `form.reset(defaultValues)` + store 重置。不采用「整体提交」形态——它会引入提交按钮并改变已验收交互。

## 提交节奏

1. `feat(T17): Dashboard 接线 — service/Query + ECharts 趋势图懒加载`
2. `feat(T18): 用户管理 CRUD 接线 — users service/Query + 列表切换`
3. `feat(T19): 商品接线与大数据虚拟列表 — 5000+ Mock + 虚拟滚动落地`
4. `feat(T20): 系统设置 RHF+Zod 表单 + 偏好链路核验`
5. `docs` 收尾（性能测量方法 / 图表懒加载证据等，如有）

每完成一个提交覆盖重写 `STATUS.md` 并推送一行进度评论（以接力块结尾）。

## 依赖与风险

- 前置：main @ `25f91fc`（PR #17/#18 已合，218/218）。
- 新依赖（白名单**终值**，裁定 1/2 已定）：`echarts`（裁定 1，**不含** `echarts-for-react`）、`@tanstack/react-virtual`（裁定 2）；各自随首次引入的提交声明理由，除此之外不新增。
- 风险：
  - 接线替换已验收页面数据源，易引入行为回归（AC-7 以 BETE-23 验收为锚，check.sh + 五页浏览器实测兜底）。
  - 5,000+ 数据进内存 store 与测试：须确定性生成、控制单测耗时（大数据用例与常规用例分层，必要时缩减测试内规模并注明）。
  - ECharts 体积进入 Dashboard chunk：懒加载 + 裁定 1 需评估 bundle 影响（T24 还会做构建分析，本任务只留证据不深优化）。
  - users/dashboard 端点为新增契约，字段须与页面既有展示（userColumns / StatCard / 活动列表）对齐，避免二次返工。
  - **勿并发跑 `check.sh` / `npm test`**：同目录并行互抢 dist/端口/计时预算会 flaky（2026-12-15 已复现），与他人检查串行错峰。
