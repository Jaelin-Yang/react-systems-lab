# BETE-23-pages — UI-04~08 五个页面 UI 批次（Spec）

> L3 任务级规格。权威顺序：L1 `PROJECT_PLAN.md` §13/§14 > L2 `docs/ui-design-spec.md` + wireframes > 本文 > issue 评论区裁定。
> 本文件与代码同 PR 更新；评论区只放裁定的**一行结论**，细则回写本文。

## 背景

- UI-00~03（spec、Tokens、Shell PR #5/#6、共享组件 PR #8）已合入 main。
- 本任务 = PROJECT_PLAN §13 UI-04~08 五个页面 UI，批次合并执行（低风险 UI 合并；数据层 T17–T20 逐任务单独审查）。
- 页面数据一律使用**明确标记的页面级占位数据**；MSW/service/Query 链路由 T06–T16、T17–T20 负责，本任务不接真实请求。

## 目标

五个一级路由页面从占位升级为符合 spec 的完整 UI 骨架与主要交互；四目标视口（1440/1024/768/390）可用；为 T17–T20 数据接入提供既定布局（不重新自由设计）。

## 范围

- **UI-04 Dashboard**：统计卡、趋势图区域（仅容器 + 响应式 + 懒加载预留，图表库 T17 接入）、时间范围切换、最近活动；Skeleton/Empty/Error/刷新反馈；抽取 StatCard / TrendBadge。
- **UI-05 用户管理**：列表 + FilterToolbar + 分页 + 操作列；新增/编辑表单弹窗或抽屉；详情 + 删除确认；字段校验/提交中/失败/成功 UI 状态。
- **UI-06 商品管理**：列表 + 筛选 + 模式切换 + 详情 Drawer；图片占位与失败占位；普通列表 vs 虚拟列表对比区；稳定滚动容器与高度策略；Loading/Empty/Error。
- **UI-07 Playground**：实验导航 + 统一实验工作区模板（说明/参数/操作/结果/日志/原理）；运行/完成/部分失败/失败/重置状态；指标卡、日志时间线、代码/结果面板；实验间状态隔离；抽取 CodeBlock / ResultPanel。
- **UI-08（本批次）**：系统设置页 UI；五页四视口视觉回归记录存 `docs/ui-review/`；修复不一致/溢出/重叠/状态缺失/交互问题；键盘焦点、可访问名称、对比度、reduced-motion 检查。
- 每页接入 UI-03 共享组件（PageHeader / PageLoading / EmptyState / ErrorState / StatusTag / ConfirmDialog / FilterToolbar / DetailDrawer / PageErrorBoundary）。

**非范围**：MSW/service/TanStack Query/Zustand/表单体系（T06–T16）；真实 API 与业务逻辑（T17–T20）；图表库与虚拟列表库接入（T17/T19 只留容器）；最终完整回归（T17–T20 后按 §14 复跑 UI-08 清单）；不改 L2 spec/wireframes；不新增依赖。

## 验收标准（AC）

- [x] AC-1 Dashboard：结构符合 wireframes/spec；Skeleton/Empty/Error/刷新下布局稳定；图表区不挤压；窄屏合理降列。
- [x] AC-2 用户管理：信息层级清楚；搜索/筛选/分页/表单/删除可操作；窄屏表格策略明确；表单错误可定位到字段。
- [x] AC-3 商品管理：图文对齐；Drawer 桌面与窄屏可用；虚拟列表对比区无塌陷/错位；视口变化正常。
- [x] AC-4 Playground：区别于普通 CRUD 页；七类实验有清晰操作与结果区；运行/重置位置明确；模拟标记清晰；窄屏可用。
- [x] AC-5 设置页 + 回归：五页同一套规范；四视口检查记录存 `docs/ui-review/`；无阻断性响应式问题；Loading/Empty/Error/Success 均检查；焦点/可访问名/对比度/reduced-motion 均检查。
- [x] AC-6 占位数据明确标记；`src/features/` 零命中直接 import mock 文件；不绕过 service 层约定。
- [x] AC-7 每页唯一 `h1` 来自 PageHeader；跨页标题层级/间距/断点一致。
- [x] AC-8 StatCard/TrendBadge/CodeBlock/ResultPanel 有显式 Props 类型 + 组件测试，不依赖业务 Feature 目录。
- [x] AC-9 lint/typecheck/build/test/prettier 全绿附真实输出；`grep -rn '!important' src/` 零命中；未运行的明确标注。
- [x] AC-10 既有测试不被破坏（基线 62 → 终态 150/150）。

## 裁定（Rulings，评论区结论回写此处）

1. **趋势色镜像规则**：TrendBadge 上涨=绿/下跌=红仅用于**趋势语义**（对比基期）；业务状态（在线/禁用等）一律走 StatusTag 语义色，二者不得混用。
2. **图表坐标轴/图例/tooltip → T17**：本批次图表区只做容器 + 响应式尺寸 + 懒加载占位，不引入图表库、不画轴。
3. **pageStates 断言可演进**：测试对占位态的断言允许随页面状态枚举扩展而演进，不视为破坏 AC-10。
4. **虚拟列表对比区**：本批次只做对比区域骨架 + 高度策略实测（768 断点），真实虚拟化 T19。
5. **Playground 模板抽象**：统一工作区模板 + 逐实验填充，禁止为七类实验预先抽象出过度通用的框架。

## 提交节奏

1. `feat(UI-04): Dashboard … + StatCard/TrendBadge`
2. `feat(UI-05): 用户管理 …`
3. `feat(UI-06): 商品管理 …`
4. `feat(UI-07): Playground … + CodeBlock/ResultPanel`
5. `feat(UI-08): 设置页 + 四视口回归记录`
6. `test/docs` 收尾

## 依赖与风险

- 前置：UI-01/02/03 已合入 main（基线 `1c42073`）。
- 风险：五页工作量大 → 分阶段提交；Playground 抽象过度 → 模板 + 填充；对比区高度策略 768 实测。
