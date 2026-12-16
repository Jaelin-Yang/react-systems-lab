# BETE-33-phase6-tests-quality — Phase 6 测试与质量保障（T26–T29）Spec

> L3 任务级规格。权威顺序：L1 `PROJECT_PLAN.md` §14 > L2 `docs/ui-design-spec.md` > 本文 > 评论区裁定。
> 本文件与代码同 PR 更新；评论区只放裁定的**一行结论**，细则回写本文。

## 背景

- Phase 5（BETE-31）已全链路合入 main：PR #24/#25，main @ `3a6e7d3`，测试 **265/265**。
- L1 §14 对本批次的总原则：**「T26–T33 测试、CI、部署和发布 — 保持原任务；补充 UI 组件测试和视觉验收记录」**。
- 本批取 Phase 6 的 T26–T29（测试与质量保障）；T30–T33（CI/部署/文档/发布）属 Phase 7，另批处理（见裁定 5）。
- 现状盘点（2026-12-17，开单时实测）：
  - **T26 大头已在位但工具选型偏离 L1 原文**：L1 写「配置 Vitest 和 Testing Library」，仓库实际是 **node:test**（`npm test` = `node --experimental-test-module-mocks --import tests/helpers/register.mjs --test tests/`）+ 自建 helpers（`register.mjs` / `domShim.mjs` / `render.mjs` / `renderHook.mjs` / `tsx-loader.mjs` / `cdp-client.mjs`）+ MSW handlers（`tests/api`、`tests/helpers`）。**未做**：覆盖率脚本（package.json 无 coverage 命令，无 c8/vitest --coverage）。L1 验收三条（命令可运行 / 不依赖真实网络 / 测试数据行为隔离）实测均已满足。
  - **T27 优先清单基本已覆盖**（265 例）：HTTP 错误转换 → `tests/api/interceptors.test.mjs`；Query Key 工具 → `tests/api/queryClient.test.mjs`；Zod schema → `tests/integration/userFormSchema.test.mjs`；表单校验 → `settings.test.mjs` / `userFormSchema.test.mjs`；列表加载/失败/空态 → `pageStates.test.mjs` / `users.test.mjs` / `dashboardQueries.test.mjs`；CRUD 反馈 → `users.test.mjs`；Error Boundary → `tests/components/PageErrorBoundary.test.mjs`。**未核**：逐项缺口清单（实施时对照 L1 逐条核，缺则补）。
  - **T28 未开始**：无 `playwright.config.*`、无 playwright 依赖；但已有自建浏览器能力——`tests/helpers/cdp-client.mjs`（headless Chrome + CDP）驱动五页四视口实测（`*-browser.test.mjs`，BETE-31 终验 109s 全绿），**尚无** L1 六条关键流程（开 Dashboard / 搜用户 / 增改删用户 / 改偏好 / Playground 实验）的端到端串联与失败截图/trace。
  - **T29 未开始**：无 `.husky/`、无 lint-staged；`CONTRIBUTING.md` 已存在（需核对是否已含提交钩子约定）。
  - **顺带核**：`.github/workflows/` 不存在（T30 属下批）；`rollup-plugin-visualizer@7.3.0` 为 BETE-31 白名单新增，勿重复引入。

## 目标

1. **T26**：补齐覆盖率脚本；对「node:test vs L1 写明的 Vitest」给出书面选型判定（裁定 1），使验收可勾选。
2. **T27**：对照 L1 优先清单逐条核验测试映射，缺项补齐；断言用户可观察行为，不追求 100% 覆盖率。
3. **T28**：按裁定 3 的路线，让 L1 六条关键流程具备可重复的自动化验证，失败时有截图/trace 类诊断。
4. **T29**：落地 pre-commit 快检（错误代码无法通过提交检查），约定与跳过规则写入 CONTRIBUTING。

## 范围

- **T26**：`coverage` 脚本接入与真实输出；测试环境隔离口径复核（无真实网络）；选型判定回写本 spec。
- **T27**：L1 优先 7 项 × 测试文件映射表（回写本 spec 或实施记录）；仅补真实缺口，不为凑数写测试。
- **T28**：按裁定 3 落地关键流程自动化（新装 Playwright 或扩展 CDP harness，含失败诊断物）；测试用 Mock API（MSW），不依赖真实后端。
- **T29**：husky + lint-staged（快检集见裁定 4）；演示「错误代码无法提交」；CONTRIBUTING 补提交约定与跳过规则说明。
- 每阶段原子提交 + `bash scripts/check.sh` 全绿 + 覆盖重写 `STATUS.md` + 一行进度评论（阶段内不带接力块，全部完成才交 qa）。

**非范围**：

- T30–T33（GitHub Actions CI、部署、README 大修、开源发布检查）—— Phase 7 另批（裁定 5）。
- 已验收 UI 的视觉与交互改动（L1 §14 硬约束）。
- Vitest 迁移（除非裁定 1 选 b）；测试框架大规模重构。
- 除裁定白名单外新增依赖；不改 L1/L2。
- 既有 265 例测试的重写（只增不破）。

## 验收标准（AC）

- [ ] AC-1 T26：覆盖率脚本可运行并附真实输出；「node:test（现状）vs Vitest（L1 原文）」选型有书面判定与依据（裁定 1 回写）；L1 T26 三条验收逐条可勾选。
- [ ] AC-2 T27：L1 优先 7 项与测试文件的映射表完整（含「已覆盖」或「补缺」结论）；补缺测试断言用户可观察行为；无意义的覆盖率数字不作为交付。
- [ ] AC-3 T28：按裁定路线，L1 六条关键流程有可重复自动化验证（干净环境可跑、Mock API）；失败时产出截图或 trace 类诊断物。
- [ ] AC-4 T29：pre-commit 检查生效（有「错误代码无法通过」的演示记录）；正常提交顺畅（快检集耗时可接受）；约定与跳过规则写入 CONTRIBUTING。
- [ ] AC-5 门禁：`bash scripts/check.sh` 全绿附真实输出；既有 265 项只增不破（基线 main @ `3a6e7d3`）；五页浏览器行为无回归。
- [ ] AC-6 新增依赖仅限裁定白名单（候选：coverage 工具、Playwright/husky/lint-staged，见各裁定）；每项说明收益与代价。

## 裁定（Rulings，评论区结论回写此处）

> 5 个候选问题由编排者开单时列出，待 tech-lead 终裁后回写本节；评论区不再作为权威源。

1. **T26 工具选型（L1 偏离）**：L1 原文「配置 Vitest」，现状 node:test 已满足三条验收。候选：a) **判定已达标**——补 coverage 脚本 + 把「node:test 选型偏离」写成书面记录（spec/README），不迁移（默认，零风险）；b) 迁移 Vitest（大改动，265 例全动，风险高、收益存疑）。
2. **T27 范围**：候选：a) **逐条核验映射，只补真实缺口**（默认）；b) 要求为 7 项各附覆盖率/分支数据报告（成本高，与 L1「不追求 100%」相悖）。
3. **T28 E2E 路线**：候选：a) 新装 Playwright（L1 原文；新依赖 + 浏览器二进制，为 T30 CI 埋下缓存需求）；b) **扩展现有 CDP harness**（`cdp-client.mjs` 已驱动五页实测；补六流程串联 + 失败截图，零新依赖）；c) 混合——本批 b，Playwright 留独立单/下批。
4. **T29 快检集**：候选：a) **staged 文件的 lint + format + typecheck 快检**（目标 <10s，全量 check.sh 留给 Hooks/CI）；b) pre-commit 跑全量 check.sh（慢，易被跳过，违反 L1「避免提交钩子过慢」）。
5. **批次边界**：候选：a) **本批严格 T26–T29，T30 CI 下一批**（默认，批次规模与前几批相当）；b) T28 若选 Playwright 则把 T30 CI 顺带进来（浏览器缓存配置同批做完）。

## 提交节奏

1. `feat(T26): coverage 脚本 + 选型判定记录`
2. `test(T27): L1 优先清单映射核验与缺口补齐`
3. `test(T28): 关键流程自动化（按裁定 3 路线）`
4. `chore(T29): husky + lint-staged 快检与 CONTRIBUTING 约定`

每完成一个提交覆盖重写 `STATUS.md` 并推送一行进度评论（阶段内不带接力块；全部完成交 qa 时才放 `[@qa]` 接力块）。

## 依赖与风险

- 前置：main @ `3a6e7d3`（PR #24/#25 已合，265/265）。
- 新依赖（白名单**候选**，待裁定）：coverage 工具（如 c8）≤1 个；Playwright（若裁定 3 选 a/c）；husky + lint-staged（T29 必需 2 个）。
- 风险：
  - T28 路线分歧是本批最大成本变量（Playwright 下载浏览器 vs CDP 自建维护）——裁定 3 必须先于 T28 动工。
  - husky 钩子若跑慢会拖累所有 agent 提交（本流程一天几十个 commit）—— 快检集必须窄，裁定 4 定死。
  - 内嵌 `vite build` 的测试（BETE-31 code-splitting）已拉长套件，新增 E2E 不得再叠加串行耗时；超时风险见 AC-5。
  - `.npmrc`（legacy-peer-deps）归 BETE-32，本批不动；新依赖安装沿用现状（勿并发跑 `check.sh` / `npm test`，同目录并行 flaky 已多次复现）。
