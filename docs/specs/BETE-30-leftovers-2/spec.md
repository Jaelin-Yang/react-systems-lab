# BETE-30-leftovers-2 — BETE-29 终验遗留：Dashboard 行为测试 + 全量用户名预检缓存 Spec

> L3 任务级规格。权威顺序：L1 `PROJECT_PLAN.md` > L2 `docs/ui-design-spec.md` > 本文 > 评论区裁定。
> 本文件与代码同 PR 更新；评论区只放裁定的**一行结论**，细则回写本文。

## 背景

- BETE-29（reviewer 3 minor + 2 nit 跟进）已全链路合入 main（代码 PR #21 `6a85a92` + 文档 PR #22 `28a3c58`），测试基线 **246/246**。
- 本单为 tech-lead 终验时从 reviewer 遗留清单中裁定**值得跟进**的 2 项 minor（issue 描述即本 spec 初稿）。
- 同批裁定**不跟进**的项（接受现状）：pageSize 守卫下 10/20/50 换页尺寸闪骨架（与基线一致非回归）；`allUsersQuery` 失败静默回退当前页（服务端 400 兜底仍在）。`scripts/watchdog.sh` 随 PR #21 预期带入 main，均不在本单范围。
- issue 描述即权威范围，本文件转录入库供 agent 按协议读取（agent 只读 spec + STATUS，不读评论历史）。

## 目标

1. Dashboard 错误态从「源码字符串断言」升级为「渲染级行为测试」。
2. 全量用户名预检查询加显式缓存策略，消除弹窗每次打开都拉全量的开销。

## 范围

1. **[minor] Dashboard 行为测试**（`tests/integration/dashboard.test.mjs:117`）：AC-2 的页面级接线（`statsQuery.isError → overviewError` 派生、`handleRetryTrend`/`handleRetryOverview` 依赖）目前仅靠源码字符串断言，未渲染 `DashboardPage`，易被同文本重构误过。需补行为测试：mock query 失败 → 渲染 `DashboardPage` → 断言 `ErrorState`（role=alert）出现 → 点重试触发两查询 refetch。源码断言删除或保留由实施者定，但行为测试必须存在且断言 UI 行为。
2. **[minor] 全量预检缓存**（`src/features/users/hooks/queries.ts:66`）：全量预检每次弹窗打开（staleTime 默认 0）都拉 `pageSize=10_000` 的全量用户对象但只用 `username` 字段。给该查询设合理 staleTime（或等价缓存手段）；若倾向新增 API 端点（字段裁剪 / 专用 usernames 端点）须先在评论区留一行结论再动（沿用 BETE-29 spec 规则）。

**非范围**：AC 之外的页面行为；上述「不跟进」裁定项；L1/L2 变更；新依赖（除非裁定新增端点，且仅限服务端契约调整）。

## 验收标准（AC）

- [x] AC-1 补 DashboardPage 行为测试：stats 或 activities query 失败 → 渲染 `ErrorState`（role=alert）、点重试触发两查询 refetch；删除或保留源码断言由实施者定，但行为测试必须存在且断言 UI 行为。
- [x] AC-2 全量用户名预检查询有显式缓存策略（staleTime/gcTime 或等价手段），断言「弹窗二次打开短时间内不重复拉全量」或等价测试；性能口径写回本 spec 注释。
- [x] AC-3 `bash scripts/check.sh` 全绿，既有测试只增不破（以合入后 main 基线 **246** 为准）。

## 实现口径回写（AC-1 / AC-2 落地细则）

- **AC-1 行为测试**：落在 `tests/integration/dashboardQueries.test.mjs`（该文件本就是「真实 effect + 真实 MSW HTTP」的数据链集成）。createRoot 真实挂载 `DashboardPage` + MSW 注入 stats/activities 500 → 轮询断言 `role=alert` 且标题为「Dashboard 数据加载失败」→ 直接调用重试按钮的 `onClick`（shim 下事件委托不挂监听，走 `__reactProps$` 真实接线）→ `request:start` 计数断言两查询各重拉一次。`dashboard.test.mjs:117` 的源码断言**保留**：它还覆盖行为测试够不到的 AC-4（useCallback 稳定依赖）静态面。
- **AC-2 性能口径**：`useAllUsernamesQuery` 显式 `staleTime = ALL_USERNAMES_STALE_TIME`（5 分钟，随代码注释落于 `src/features/users/hooks/queries.ts`）。口径：全量 `pageSize=10_000` payload 大、预检只消费 `username` 集合；集合仅由本页 CRUD 变动，而 mutations 前缀失效 `userKeys.lists()` **不受 staleTime 影响**（失效后首次打开仍强制重拉），故窗口可放长到 5 分钟 —— 校验往返、关错再开等短间隔重复开弹窗命中缓存不重复拉全量；超窗（或被 gcTime 回收）按陈旧重拉一次，兜底外部变动。与全局 `QUERY_STALE_TIME`（30s 通用列表策略）分立，按「重查询」单独立策。测试：`usersQueries.test.mjs`「BETE-30 AC-2」（断言二次打开请求数不增 + `query.options.staleTime` 显式值 + CRUD 失效后仍强制重拉）。
- **未新增 API 端点**（字段裁剪 / 专用 usernames 端点）：默认零依赖方案，无需触发「先留一行结论再动」的端点裁定流程。

## 裁定（Rulings，评论区结论回写此处）

（本单范围由 tech-lead 开单时即为终稿，无候选裁定；如实施中出现「新增 usernames 端点」倾向，须先在此追加一行结论再动代码。）

## 提交节奏

1. 建议两个原子提交：① Dashboard 行为测试 ② 预检缓存策略 + 测试；单提交亦可（改动量小）。
2. `bash scripts/check.sh` 全绿 + 覆盖重写 `STATUS.md` + 一行进度评论（接力块结尾）。

## 依赖与风险

- 前置：main @ `28a3c58`（PR #21/#22 已合，246/246）。
- 新依赖：无（默认方案零依赖）。
- 风险：
  - 行为测试需 mock query 失败态，注意与既有 MSW/Query 测试基建一致，勿引入并发跑测试的共享状态。
  - staleTime 改动触碰 BETE-29 刚验收的跨页重名预检行为（AC-1 锚），断言「短时间二次打开不重复拉全量」须与既有预检测试兼容。
  - **勿并发跑 `check.sh` / `npm test`**（同目录并行 flaky，已多次复现）。
