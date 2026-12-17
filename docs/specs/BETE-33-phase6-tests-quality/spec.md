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

## 目标

1. **T26**：补齐覆盖率脚本；对「node:test vs L1 写明的 Vitest」给出书面选型判定（裁定 1），使验收可勾选。
2. **T27**：对照 L1 优先清单逐条核验测试映射，缺项补齐；断言用户可观察行为，不追求 100% 覆盖率。
3. **T28**：按裁定 3 的路线，让 L1 六条关键流程具备可重复的自动化验证，失败时有截图/trace 类诊断。
4. **T29**：落地 pre-commit 快检（错误代码无法通过提交检查），约定与跳过规则写入 CONTRIBUTING。

## 范围

- **T26**：`coverage` 脚本接入与真实输出；测试环境隔离口径复核（无真实网络）；选型判定回写本 spec。
- **T27**：L1 优先 7 项 × 测试文件映射表（回写本 spec 或实施记录）；仅补真实缺口，不为凑数写测试。
- **T28**：按裁定 3 落地关键流程自动化（扩展 CDP harness，含失败诊断物）；测试用 Mock API（MSW），不依赖真实后端。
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
- [ ] AC-6 新增依赖仅限裁定白名单（coverage 工具、husky、lint-staged）；每项说明收益与代价。

## 裁定（Rulings，评论区结论回写此处）

**终裁（tech-lead，2026-12-17）：1a / 2a / 3b / 4a / 5a**

1. **T26 工具选型（L1 偏离）— 裁定 a（判定已达标，不迁移）**：node:test 现状已满足 L1 三条验收；补 `coverage` 脚本 + 把「node:test 选型偏离 L1 原文」写成书面记录（spec/README，随本批 PR），不迁移 Vitest。
2. **T27 范围 — 裁定 a（逐条核验，只补真实缺口）**：对照 L1 优先 7 项逐条核测试映射，缺则补；不为 7 项各附覆盖率/分支数据报告（与 L1「不追求 100%」相悖）。
3. **T28 E2E 路线 — 裁定 b（扩展现有 CDP harness，不装 Playwright）**：基于 `tests/helpers/cdp-client.mjs` 补 L1 六条关键流程串联 + 失败截图，零新依赖；偏离 L1 原文的依据与裁定 1 同口径书面记录（复用 BETE-31 已验证能力，避免浏览器二进制下载与 T30 CI 缓存成本），Playwright 留待 Phase 7 按 CI 需要再议。
4. **T29 快检集 — 裁定 a（staged 快检）**：pre-commit 只跑 staged 文件的 lint + format + typecheck（目标 <10s）；全量 `check.sh` 留给 Hooks/CI，避免拖累高频提交。
5. **批次边界 — 裁定 a（严格 T26–T29）**：T30 CI 严格留下一批，本批不引入 GitHub Actions 与浏览器缓存配置。

**裁定后依赖白名单（AC-6 定稿）**：coverage 工具（c8 或等价，≤1）+ husky + lint-staged，共 3 个 devDependency；**不引入 Playwright**；`rollup-plugin-visualizer` 为 BETE-31 已有，勿重复引入。

### 裁定 1 书面记录：node:test（现状）vs Vitest（L1 原文）

- **结论**：维持 node:test，不迁移 Vitest（裁定 1a）。
- **依据**：
  1. L1 T26 的三条验收（测试命令可运行 / 不依赖真实网络 / 测试数据与行为隔离）实测均已满足——迁移不带来任何验收增量。
  2. 现有 265 例（含自建 SSR 渲染、domShim、hook 渲染、模块 mock、MSW 隔离）全部跑在 node:test 上，迁移 Vitest 属测试框架大规模重构，违反本批「既有测试只增不破、不重构」的范围约束，且有回归风险。
  3. node:test 为 Node 内置测试运行器，零依赖、启动快；覆盖率由 c8（V8 原生覆盖率采集）补齐，与运行器解耦。
- **代价**：无 Testing Library 官方 API（自建 `render.mjs` / `renderHook.mjs` 等价封装）；无 Vitest watch/IDE 集成。当前个人项目场景下收益不抵迁移成本；若 Phase 7 CI 或贡献者体验提出需求，再单独立项评估。

### 裁定 3 书面记录：CDP harness（现状）vs Playwright（L1 原文）

- **结论**：扩展现有 `tests/helpers/cdp-client.mjs`，不安装 Playwright（裁定 3b）。
- **依据**：与裁定 1 同口径——BETE-31 已用该 harness 完成五页四视口 109s 全绿实测，能力经过验证；零新增依赖（AC-6 白名单不含 Playwright）；避免浏览器二进制下载与 T30 CI 缓存成本。Playwright 留待 Phase 7 按 CI 实际需要再议。
- **代价**：无 Playwright 的 trace/video 生态；失败诊断用 CDP `Page.captureScreenshot` 截图补齐（见 T28 实施记录）。

## 提交节奏

1. `feat(T26): coverage 脚本 + 选型判定记录`
2. `test(T27): L1 优先清单映射核验与缺口补齐`
3. `test(T28): 关键流程自动化（按裁定 3 路线）`
4. `chore(T29): husky + lint-staged 快检与 CONTRIBUTING 约定`

每完成一个提交覆盖重写 `STATUS.md` 并推送一行进度评论（阶段内不带接力块；全部完成交 qa 时才放 `[@qa]` 接力块）。

## 实施记录

### T26：coverage 脚本与选型判定（2026-12-17）

- 新增 devDependency：`c8@^12.0.0`（白名单 1/3，coverage 工具）。
- `package.json` 新增脚本：`"coverage": "c8 --reporter=text --reporter=lcov npm test"`。
- 真实输出见 `STATUS.md` 与完成评论（`npm run coverage` 全量跑通，text 报告落 `coverage/lcov.info`）。
- 选型判定：见上节「裁定 1 书面记录」。

### T27：L1 优先 7 项映射核验（2026-12-17）

| #   | L1 优先项               | 测试文件（逐条实核 test 标题）                                                                                                                                                                                           | 结论   |
| --- | ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------ |
| 1   | HTTP 错误转换           | `tests/api/interceptors.test.mjs`：401/403/500 归一 kind+status、401 闩锁、tokenProvider 抛错、敏感数据脱敏                                                                                                              | 已覆盖 |
| 2   | Query Key 工具函数      | `tests/api/queryClient.test.mjs`：搜索/分页/筛选参数进 Key 互不串写、retry 策略按 ApiError 分型                                                                                                                          | 已覆盖 |
| 3   | Zod schema              | `tests/integration/userFormSchema.test.mjs`：必填/格式/枚举/trim/唯一（含编辑排除自身）                                                                                                                                  | 已覆盖 |
| 4   | 表单校验                | `tests/integration/userFormSchema.test.mjs`（RHF+zodResolver 收敛）、`tests/integration/settings.test.mjs`（settingsPrefsSchema 出厂过/越界拒）                                                                          | 已覆盖 |
| 5   | 用户列表加载/失败/空态  | `tests/integration/users.test.mjs`（就绪/无匹配/暂无/接口失败 ErrorState+重试）、`pageStates.test.mjs`（骨架 role=status）、`dashboardQueries.test.mjs`（stats/activities 失败 → role=alert + 重试 refetch）             | 已覆盖 |
| 6   | CRUD 操作反馈           | `tests/integration/users.test.mjs`（新增弹窗必填、编辑回填+失败 role=alert 保留输入、提交中 loading、删除确认危险按钮）、`tests/integration/users-browser.test.mjs`（成功关窗+播报、删除确认→行移除+播报，CDP 行为实测） | 已覆盖 |
| 7   | Error Boundary fallback | `tests/components/PageErrorBoundary.test.mjs`：渲染抛错兜底 ErrorState（重试+错误详情）、重试恢复 children、自定义 fallback 优先                                                                                         | 已覆盖 |

- 结论（2026-12-17 逐文件实核）：7/7 已覆盖，无真实缺口，未新增测试（裁定 2a「只补真实缺口」）；断言均为用户可观察行为（可见文本、aria-live 播报、行移除、表单错误态、重试恢复），不依赖内部实现；不附覆盖率数据报告（裁定 2a）。

### T28：关键流程自动化（按裁定 3b 路线）（2026-12-17）

- `tests/helpers/cdp-client.mjs` 新增 `captureScreenshot(session, filePath)`：CDP `Page.captureScreenshot` → PNG 落盘（父目录自动创建；`test-results/` 已在 `.gitignore`），零新增依赖。
- 新增 `tests/integration/critical-flows-browser.test.mjs`（端口 5279；**单 vite dev 实例 + 单浏览器会话**串联全部流程，不叠加串行启动成本）：
  1. **打开 Dashboard**（`openShellPage` 清 localStorage → 干净环境；h1 + 统计卡「用户数」落地）；
  2. **搜索用户**（SPA 导航 → 防抖过滤「郑十」→ 共 1 条 → 清空恢复 12 条）；
  3. **新增用户**（`qa_t28` → 关窗 + 播报「用户列表已更新」+ 共 13 条）；
  4. **编辑用户**（同对象改邮箱 → 行内回显 `t28_edit@example.com`）；
  5. **删除用户**（确认框「删除用户 qa_t28？」→ 播报「用户已删除」+ 筛选态共 0 条 + 行移除）；
  6. **修改系统偏好**（Switch「默认折叠侧栏」→ aria-live「已应用」+ Switch 选中 + 效果预览「侧栏折叠」联动）；
  7. **触发 Playground 实验**（failRate=0 → 运行 → 徽标「已完成」+ 总耗时 + 模拟标记日志）。
- **失败诊断（AC-3）**：每步经 `step()` 包裹，断言失败即截图 `test-results/critical-flows/<step>-<ts>.png` 并把落盘路径写入错误信息（实测已触发过一次并成功落盘）；另有截图能力实测用例（`capability-dashboard.png` 存在且 >0 字节）。
- Mock API：vite dev 浏览器内 MSW 拦截，不依赖真实后端；干净环境可重复运行。
- 耗时实测：串联用例 10.3s + 截图能力用例 2.5s（合计 ~16s）。
- **反 flaky 垫底启动（全量门禁实测 2/2 各挂 1 例后加装）**：`before()` 先等既有浏览器套件（5273–5278）全部退出再启动本套件。原因：全量并行时 6 份 vite+Chrome 叠加把无关计时用例挤出边界——`health.test.mjs` 成功场景实测 760ms > 600ms 上限、`ui-regression` 在 openShellPage 与几何测量之间遭遇导航竞态（header 瞬时为 null）；垫底串行后并发峰值回到基线 5 份，且不改全局 `--test-concurrency`、不动既有测试。独立运行无对端时 10s 探测超时照常启动。

### T29：pre-commit 快检（2026-12-17）

- 新增 devDependency：`husky@^9.1.7` + `lint-staged@^17.7.0`（白名单 2/3、3/3；累计 3 个，无 Playwright）。
- `package.json`：`"prepare": "husky"`（npm install 自动装钩）+ `lint-staged` 配置（staged 的 `eslint --fix` + `prettier --write`，js/ts/mjs 类与 json/md/css/less/yml 分组）。
- `.husky/pre-commit`（裁定 4a 快检集）：`npx lint-staged --no-stash` → `npm run typecheck`（全量 `tsc --noEmit`，实测约 3.6s；lint 只跑 staged 文件）；目标 <10s。全量 `check.sh` 留给 Hooks/CI。
- `--no-stash` 依据：本仓 worktree 与主检出共享一份 git stash 列表（仓库规则禁用 stash），且 agent 提交总是整文件暂存，无需 lint-staged 备份暂存。
- **「错误代码无法提交」演示（AC-4）**：构造 `tests/t29-demo-error.mjs`（`undefinedThing` → eslint `no-undef` 错误、不可自动修复），`git add` 后 `git commit` → lint-staged 报错 + `husky - pre-commit script failed (code 1)`，HEAD 停在上一提交，文件仍处于暂存态；演示后已清理，未入库。
- 约定与 `--no-verify` 跳过规则（仅限元数据类紧急操作、跳过后必须补跑 check.sh）已写入 `CONTRIBUTING.md`「提交钩子」段。

## 依赖与风险

- 前置：main @ `3a6e7d3`（PR #24/#25 已合，265/265）。
- 新依赖（白名单，已终裁）：c8（T26）+ husky + lint-staged（T29），共 3 个 devDependency；**不引入 Playwright**。
- 风险：
  - T28 路线分歧是本批最大成本变量——已按裁定 3b 消解。
  - husky 钩子若跑慢会拖累所有 agent 提交——快检集按裁定 4 定死为 staged lint + format + typecheck。
  - 新增 E2E 不得叠加串行耗时——关键流程串联复用单个 vite dev 实例与单浏览器会话。
  - `.npmrc`（legacy-peer-deps）归 BETE-32，本批不动；勿并发跑 `check.sh` / `npm test`。
