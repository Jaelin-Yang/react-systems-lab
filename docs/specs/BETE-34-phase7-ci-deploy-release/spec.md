# BETE-34-phase7-ci-deploy-release — Phase 7 CI / 部署 / 文档 / 发布（T30–T33）Spec

> L3 任务级规格。权威顺序：L1 `PROJECT_PLAN.md` §14 > L2 `docs/ui-design-spec.md` > 本文 > 评论区裁定。
> 本文件与代码同 PR 更新；评论区只放裁定的**一行结论**，细则回写本文。

## 背景

- Phase 6（BETE-33）已全链路合入 main：PR #26，main @ `01cedd5`，测试 **275/275**，`check.sh` ALL PASS（lint / typecheck / test / build / prettier / no-!important）。
- L1 §14 对本批次的总原则：**「T26–T33 测试、CI、部署和发布 — 保持原任务；补充 UI 组件测试和视觉验收记录」**。
- 本批取 Phase 7 的 T30–T33（CI / 部署 / 文档 / 发布检查）；T26–T29 已在 BETE-33 完成（裁定 5a 严格分批）。
- 现状盘点（2026-12-17，开单时实测）：
  - **T30 未开始**：`.github/workflows/` 不存在；无 `engines` / `packageManager` / `.nvmrc`（本机 node v26.13.1、npm 12.2.3）；`package.json` 的 `prepare = "husky || true"` 已为 CI 兼容收口（BETE-33）；lockfile 在位（`npm ci` 可用）。
  - **T31 未开始**：无 `base` 配置（vite.config.ts 默认 `/`）、无 `404.html`/SPA fallback、无部署 workflow；**MSW 生产行为是本批最大决策点**——`src/mocks/start.ts` 当前 `if (!import.meta.env?.DEV) return`，生产构建完全不启 Mock，而本项目无真实后端：直接部署则所有数据页空转/报错。
  - **T32 部分在位**：README 已含项目介绍 / 技术栈 / 本地运行 / 文档链接 / Roadmap / 贡献入口；**缺**：在线 Demo 链接（待 T31）、功能截图或 GIF（全仓无 png 截图资产）、项目结构、架构概览、测试基线已过期（README 写「当前基线 246 项」，实际 275）；L1 建议的 `docs/architecture.md` / `request-layer.md` / `server-state.md` / `testing.md` / `decisions/` 均不存在（已有 request-governance / query-key-convention / feature-boundaries / performance-report 可复用链接）；License 段写「暂未设置」。
  - **T33 未开始**：无 LICENSE 文件；`npm audit --omit=dev` 0 vulnerabilities（2026-12-17 实测）；`.env.example` 无真实密钥；tracked 文件无 .env/secret；README/Roadmap 版本停在 v0.3.0 已合、v0.4.0（Quality engineering：测试、CI 和部署）未标记。
  - **顺带核**：`.npmrc`（legacy-peer-deps）归 BETE-32 backlog，本批不动。

## 目标

1. **T30**：GitHub Actions CI——PR 自动执行「安装依赖（lockfile）→ ESLint → TypeScript 检查 → 测试 → 生产构建」，失败步骤可定位，不泄漏 Secrets，Node 与包管理器版本明确。
2. **T31**：部署在线 Demo（公开 URL），配置子路径 base、SPA 路由 fallback、生产环境 MSW 安全演示口径，验证刷新子路由与静态资源路径。
3. **T32**：README 补齐 L1 全项（含 Demo 链接、截图/GIF、项目结构、架构概览、Roadmap、License），文档与实际代码一致、无过期命令与虚假说明。
4. **T33**：开源发布前检查（密钥/个人信息/本地文件、License、依赖漏洞、README/截图/Demo、CI 状态），标记首个稳定里程碑版本。

## 范围

- **T30**：`.github/workflows/ci.yml`（触发：pull_request；步骤按 L1 五步）；Node 版本钉死（`engines` + workflow `node-version` 同源）；包管理器固定 `npm ci`；浏览器套件是否进 CI 见裁定候选 1。
- **T31**：部署 workflow 与托管平台选择（裁定候选 2）；`vite.config.ts` `base`；SPA fallback（如 `404.html`）；生产 MSW 口径（裁定候选 3）；部署后人工/自动验证刷新子路由与资源路径，结果回写本 spec。
- **T32**：README 补项与过期内容修正（测试基线 246→275 等）；截图/GIF 采集（可用既有 CDP harness `captureScreenshot`，零新依赖）；L1 建议文档按裁定候选 4 的范围补齐。
- **T33**：LICENSE（裁定候选 5）；密钥/个人信息扫描清单逐项过；`npm audit`；CI 状态确认；版本标记（裁定候选 6）。
- 每阶段原子提交 + `bash scripts/check.sh` 全绿 + 覆盖重写 `STATUS.md` + 一行进度评论（阶段内不带接力块，全部完成才交 qa）。

**非范围**：

- T26–T29（已完成）；BETE-32 `.npmrc` 收口（backlog）。
- 已验收 UI 的视觉与交互改动（L1 §14 硬约束）。
- 真实后端 / 真实 API 接入；密钥类 Secrets 管理（本项目无密钥）。
- 除裁定白名单外新增依赖；不改 L1/L2。
- 既有 275 例测试的重写（只增不破）。

## 验收标准（AC）

- [ ] AC-1 T30：PR 触发 CI 且五步（install/ESLint/tsc/test/build）齐全；失败步骤在 Actions 界面可明确归因；workflow 与文档不出现任何 Secrets；Node 版本与包管理器版本在 workflow 与 `package.json`（或 `.nvmrc`）中明确且一致。
- [ ] AC-2 T31：公开 URL 可访问；页面刷新与路由跳转正常（含直接访问子路由）；静态资源在子路径下加载正确；生产构建不暴露密钥或开发调试信息；MSW 生产口径按裁定落地并有验证记录。
- [ ] AC-3 T32：README 含 L1 全项（介绍/目标、在线 Demo、截图或 GIF、技术栈、本地运行、项目结构、架构概览、测试和构建命令、Roadmap、贡献、License）；新用户能按 README 独立启动；文档与代码一致（测试基线等数字实测核对）；无过期命令与未实现功能的虚假说明。
- [ ] AC-4 T33：密钥/个人信息/本地文件检查清单逐项通过（附记录）；LICENSE 按裁定存在且 README License 段一致；依赖漏洞检查有真实输出；CI 状态绿；版本标记按裁定落地。
- [ ] AC-5 门禁：`bash scripts/check.sh` 全绿附真实输出；既有 275 项只增不破（基线 main @ `01cedd5`）。
- [ ] AC-6 新增依赖仅限裁定白名单（默认候选：**零新依赖**，见候选 7）；每项说明收益与代价。

## 裁定（Rulings，评论区结论回写此处）

> 7 个候选问题由编排者开单时列出，**tech-lead 已终裁（2026-12-17）并回写本节**；评论区不再作为权威源。

1. **T30 CI 跑不跑浏览器套件**：a) 完整 `check.sh` 单 job（含 CDP 浏览器套件，ubuntu-latest 自带 Chrome，全量约 3–4 分钟）；b) 拆两 job（快检 lint/tsc/test/build 先行 + 浏览器套件并行）；c) CI 只跑非浏览器测试，浏览器套件仅本地。 — **终裁：1a**（L1 五步拆为独立 `run:` 步骤保证失败可归因；浏览器套件随 `npm test` 全量执行，不拆 job、不加测试过滤；首跑实测 Chrome headless，记录见下「验证记录」）。
2. **T31 托管平台**：a) GitHub Pages（同仓库零额外账号，Actions 直接部署）；b) Cloudflare Pages；c) Vercel/Netlify。 — **终裁：2a**（子路径 `/react-systems-lab/`，`deploy.yml` 走 Pages OIDC 最小权限）。
3. **T31 生产 MSW 口径**：a) 演示配置启用（`VITE_ENABLE_MSW` 显式 true 时生产也启 Mock——mock 数据随包公开、无密钥，是无后端 demo 的唯一可行口径；改 `start.ts` 早退条件）；b) 维持生产关闭（demo 数据页将全部空转/报错，仅展示静态壳）。 — **终裁：3a**（常规生产构建默认关闭；Demo 构建注入 `VITE_ENABLE_MSW=true` 显式开启）。
4. **T32 文档范围**：a) README 硬性全项 + 补 `docs/architecture.md`、`docs/testing.md` 两篇核心，其余以既有文档链接（request-governance / query-key-convention / feature-boundaries / performance-report）；b) L1 建议五篇全补 + `docs/decisions/`。 — **终裁：4a**。
5. **T33 License**：a) MIT（个人作品集惯例、改动许可可随时调整——版权归项目所有者）；b) Apache-2.0；c) 其他。 — **终裁：5a**（LICENSE 文件与 README License 段一致）。
6. **T33 版本标记**：a) 按 README Roadmap 打 `v0.4.0`（Quality engineering：测试、CI 和部署——与已公开 Roadmap 一致）；b) L1 原文 `v0.1.0`（与 Roadmap 冲突，需同步改 Roadmap）。 — **终裁：6a**（Roadmap 不动；注解 tag `v0.4.0` 已推送）。
7. **依赖白名单**：a) **零新依赖**（T30–T33 均为配置/文档/流程，Actions 与 Pages 均为平台能力）；b) 白名单候选待提（提报时附收益代价）。 — **终裁：7a**（本批新增依赖 0；任何新依赖须先在本 issue 提报获批）。

**终裁汇总：1a / 2a / 3a / 4a / 5a / 6a / 7a。**

### 验证记录（裁定 1a/2a/3a 要求的回写）

- **CI 首跑（裁定 1a：Chrome headless 实测）**：PR #27 检查 `ci` 绿（run `50010703002` attempt 2，总 3m8s，289/289）。步骤实测：Setup Node ~1s / npm ci 10s / ESLint 5s / TypeScript 4s / **Test 157s**（其中浏览器实测套件 headless Chrome + CDP 32.1s，四视口诊断全过）/ Production build ~1s / Prettier 4s / no-!important <1s。`QA_CHROME_PATH=/usr/bin/google-chrome` 在 runner 预装 Chrome 下验证可用。两次失败记录：① 首个历史 run `50008332582`——`spa-404-fallback` 写死项目 `dist` 导致 code-splitting 测试（`--outDir /tmp/…`）阶段 ENOENT，修复 `3a1a964`（插件经 `configResolved` 随本次构建解析 outDir，回归锁入 AC 白盒）；② attempt 1——`ui-regression` AC-5 键盘焦点用例偶发 flaky（/products 首个 Tab 落 BODY），同 commit 无关、本地与 attempt 2 复跑均过，`gh run rerun --failed` 后绿（未改 CI 配置）。
- **子路径本地实测（裁定 2a/3a，AC-2 验证记录）**：以 `VITE_BASE=/react-systems-lab/ VITE_ENABLE_MSW=true VITE_API_BASE_URL=/react-systems-lab` 构建，`vite preview`（**preview 进程须同样注入 `VITE_BASE`**，否则 base 回落 `/`、子路径请求落 SPA fallback）+ 真实 headless Chrome 9/9 过：直访/刷新 `/react-systems-lab/users` 渲染用户管理且 pathname 保持子前缀；根路径归位 Dashboard；文档内资源引用（含运行时 modulepreload 绝对 URL，按 pathname 解析）全部落在 `/react-systems-lab/` 下；页面内 `fetch('/react-systems-lab/api/health')` 命中 MSW 返回 `{"code":"OK",…,"version":"0.4.0","mock":true}`（3a 演示口径）；Dashboard 无错误态；Sidebar 导航到商品管理正常。`dist/404.html` 与 `index.html` 一致。
- **线上公开 URL（AC-2 线上三项，dev 实测 2026-12-17）**：Pages 已启用（build_type=workflow），地址 `https://jaelin-yang.github.io/react-systems-lab/`；PR #27 合并（merge `2eec364`）后 deploy run `50030447046` success，首部署完成。dev 以 fetch + headless Chrome（复用 CDP harness，**13/13 PASS**）实测：① 根路径 200 应用壳（生产 HTML 无 `/@vite/client` 调试痕迹），Sidebar SPA 导航到 `/products` 正常，子路径整页刷新后仍渲染；② 直接访问 `/users` 冷导航返回 HTTP 404 + `404.html` 应用壳（GitHub Pages SPA fallback 正确形态，前端路由接管），渲染「用户管理」且 pathname 保持 `/react-systems-lab/` 前缀；③ 运行时同源资源 25 个全部落在 `/react-systems-lab/` 下（外链仅头像 CDN），生产 MSW 演示口径（裁定 3a）出数 `{"code":"OK",…,"version":"0.4.0","mock":true}`、`/users` 表格 11 行非空。**qa 复验（AC-2 权威补验）：已通过（2026-12-17）** —— qa 独立实测线上三项 **7/7 PASS**
  （[通过] 评论 `01a28398-1a0d-76eb-bf82-3b96dbe66a23`，本 issue 线程）：① 根路径 200 应用壳、
  Sidebar SPA 导航 h1 切「商品管理」、子路径整页刷新正常；② `/users` 冷导航 404 + 404.html
  应用壳渲染「用户管理」，pathname 保持子前缀；③ 运行时同源资源 **25/25 越界 0**（curl 亦确认
  `index-*.js` / `rolldown-runtime` / `index-*.css` 均 200），生产 MSW 出数
  `{"code":"OK",…,"version":"0.4.0","mock":true}`、`/users` 表格 11 行非空；同轮
  `check.sh` ALL PASS、`npm test` 289/289。reviewer 同帖抽查一致（轻量 fetch：根 200、
  `/users` 404+壳、资源前缀、0 处 `/@vite/client`）。**AC-2 线上三项至此闭环**。

## 提交节奏

1. `ci(T30): GitHub Actions 流水线 + Node 版本钉死`
2. `feat(T31): 部署配置（base/fallback/MSW 演示口径）+ 部署 workflow`
3. `docs(T32): README 全项补齐与截图 + 架构/测试文档`
4. `chore(T33): 开源发布检查清单 + LICENSE + 版本标记`

每完成一个提交覆盖重写 `STATUS.md` 并推送一行进度评论（阶段内不带接力块；全部完成交 qa 时才放 `[@qa]` 接力块）。

## 依赖与风险

- 前置：main @ `01cedd5`（PR #26 已合，275/275，check.sh ALL PASS）。
- 新依赖（白名单**候选**，待裁定）：默认 0。
- 风险：
  - **T31 MSW 生产口径是本批最大功能决策**——裁定 3 必须先于 T31 动工，选 b 则 Demo 无数据（与「公开 URL 可访问、页面正常」的验收精神冲突）。
  - GitHub Pages 子路径（`/react-systems-lab/`）易漏配：`vite base`、绝对路径资源、SPA fallback 三处必须一致验证。
  - CI 浏览器套件依赖 runner 预装 Chrome 与 headless 可用性——若 1 选 a/b，首跑需实测并记录。
  - CDP 截图采集依赖本机 Chrome；截图产物入库体积需控制（选小尺寸/关键页）。
  - 勿并发跑 `check.sh` / `npm test`（同目录并行 flaky 已多次复现）。
  - `.npmrc`（legacy-peer-deps）归 BETE-32，本批不动；新依赖安装沿用现状。
