# BETE-29-review-leftovers — BETE-28 遗留：reviewer 3 minor + 2 nit 跟进 Spec

> L3 任务级规格。权威顺序：L1 `PROJECT_PLAN.md` > L2 `docs/ui-design-spec.md` > 本文 > 评论区裁定。
> 本文件与代码同 PR 更新；评论区只放裁定的**一行结论**，细则回写本文。

## 背景

- BETE-28（T17–T20 业务页面接线）已合入 main（PR #19 `9c9ae7f` + PR #20 `5143329`），测试基线 **238/238**。
- reviewer 终审 APPROVED（无 blocker/major），遗留 3 minor + 2 nit 由 tech-lead 开本单跟进（原 issue 描述即本 spec 的初稿）；第 6 个 nit（工作区 qa 超时诊断 dump）已由 tech-lead 终验时还原工作树，不在本单。
- 本单为合入后的质量跟进，不阻塞 BETE-28（已 done）。

## 目标

修复 reviewer 指出的 5 项遗留：跨页重名预检失效、Dashboard 错误态静默、翻页骨架闪烁、`useCallback` 形同虚设、演示口径旧文案。

## 范围

1. **[minor] 跨页重名校验**（`src/features/users/UsersPage.tsx:255`）：`existingUsernames={users.map(...)}` 中 `users` 在 T18 后为**当前页**数据（改动前是全量本地数组），跨页重名的前端预检失效，仅剩服务端 400 兜底。
2. **[minor] Dashboard 错误态**（`src/features/dashboard/DashboardPage.tsx:46`）：stats/activities 查询失败时 `status` 仍为 ready、`data ?? []` 渲染为空态，错误被静默吞掉（刷新按钮是唯一隐式重试），与 trend 完整 error 分支不一致。
3. **[minor] 骨架闪烁**（`UsersPage.tsx:91` / `ProductsPage.tsx` 同理）：翻页/筛选键变化首拉即出全页骨架（`isPending` 无延迟，未用 `placeholderData: keepPreviousData`），与 L2 §5.3「超过 300ms 才上 Loading」不符。
4. **[nit] `handleRetryTrend` 依赖**（`DashboardPage.tsx:78`）：依赖 `[trendQuery]`，对象每渲染新建，`useCallback` 形同虚设。
5. **[nit] 旧演示文案**（`src/features/products/ProductsView.tsx:96`）：「浏览与筛选演示数据集」为旧口径，T19 已接 API 全量数据，与 T17 移除演示标记的口径不一致。

**非范围**：AC 之外的页面行为；L1/L2 变更；新依赖；BETE-28 已验收功能的重构。

## 验收标准（AC）

- [x] AC-1 跨页重名校验恢复：新增/编辑提交前做跨页 username 唯一性校验，或 modal 错误中明确提示「该用户名已存在」；有测试断言。
- [x] AC-2 Dashboard stats/activities 查询失败展示 `ErrorState`（含重试），不再静默渲染空态；有测试断言。
- [x] AC-3 翻页/筛选切换不闪全页骨架（`keepPreviousData` 或 300ms 延迟上骨架），符合 L2 §5.3；有测试或等价断言。
- [x] AC-4 `handleRetryTrend` 依赖修正（改依赖 `trendQuery.refetch` 或去掉 `useCallback`）；`ProductsView` 文案更新为接线后口径（非演示数据）。
- [x] AC-5 `bash scripts/check.sh` 全绿，既有测试只增不破（以合入后 main 基线 **238** 为准）。

## 裁定（Rulings，评论区结论回写此处）

- （开单时）本单范围即为终稿，无候选裁定。
- （终验 2026-12-16）reviewer 遗留清单处置：2 项可跟进 minor（Dashboard 行为测试、全量预检缓存策略）→ BETE-30（backlog）；2 项 nit（pageSize 守卫下 10/20/50 换页闪骨架、`allUsersQuery` 失败静默回退）接受现状不跟进；`scripts/watchdog.sh`（de4c248）确认为预期带入。
- （终验 2026-12-16）不引入 CHANGELOG：历史用户可见变更由 `PROJECT_PLAN.md` + `docs/specs/*/STATUS.md` 承载；如需引入另行开单。
- （终验 2026-12-16）本 spec 勾选与 `STATUS.md` 回写并入文档 PR #22（原属 tech-lead 维护，由 tech-lead 提交），不另开 PR。

## 提交节奏

1. 按 minor/nit 分组原子提交（建议：① 用户跨页重名 + 骨架闪烁 ② Dashboard 错误态 + useCallback ③ 文案），或单提交亦可（改动量小）。
2. `bash scripts/check.sh` 全绿 + 覆盖重写 `STATUS.md` + 一行进度评论（接力块结尾）。

## 依赖与风险

- 前置：main @ `5143329`（PR #19/#20 已合，238/238）。
- 新依赖：无。
- 风险：
  - 跨页重名校验涉及「拿全量用户名」的实现选型（轻量 list 接口 / 服务端校验提示），实施者若倾向新增端点须先在评论区留一行结论再动。
  - `keepPreviousData` 改动会触碰已验收的列表交互（AC-7 隔离锚 = BETE-28 验收态），check.sh 五页浏览器实测兜底。
  - **勿并发跑 `check.sh` / `npm test`**（同目录并行 flaky，已复现）。
