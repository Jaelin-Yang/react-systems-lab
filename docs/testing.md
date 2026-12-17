# 测试说明

> 面向贡献者的测试指南（BETE-34 T32）：测试栈、分层、运行方式、Mock 复用、
> 浏览器套件与提交约定。测试基线（用例总数）以根目录 README「本地运行」标注的实测值为准。

## 测试栈

- **node:test**（`node --test`）—— Node 内置测试运行器，零测试框架依赖（不引 Jest / Vitest）。
- **零依赖 helpers**（`tests/helpers/`）：
  - `register.mjs` → `tsx-loader.mjs`：`module.register` 钩子，node 进程直接 import `src/**/*.tsx`；
  - `render.mjs`：`react-dom/server` SSR 渲染 + 最小 DOM shim + `mock.module('react-dom')`
    屏蔽 portal——antd 的 Modal/Drawer 等在 SSR 下内联渲染，可对真实结构断言；
  - `renderHook.mjs`：hook 渲染助手；`cdp-client.mjs`：headless Chrome CDP 会话（见下）。
- **覆盖率**：`npm run coverage`（c8，text + lcov）。

## 分层与目录

| 位置                                | 内容                                                                                            |
| ----------------------------------- | ----------------------------------------------------------------------------------------------- |
| `tests/api/`                        | 请求层单测：Client、拦截器（复位约定）、取消、Query 策略                                        |
| `tests/components/`                 | 13 个共享组件的 SSR 结构 / 交互断言                                                             |
| `tests/app/`                        | 应用壳层：providers 接线、code-splitting 白盒                                                   |
| `tests/integration/`                | 页面状态、查询接线、治理/边界约束、`*-browser` 浏览器套件、各批次 AC 白盒（`bete*-*.test.mjs`） |
| `tests/mocks/`                      | MSW 数据隔离（业务不得直引 mock 数据）、health handler                                          |
| `tests/acceptance.test.mjs`         | 跨页面 acceptance 汇总                                                                          |
| `tests/shell-acceptance.test.mjs`   | Shell 布局与导航 acceptance                                                                     |
| `tests/performance-report.test.mjs` | 性能报告数据与复现步骤一致性                                                                    |

两类断言互补：

- **行为断言**——渲染输出、HTTP 拦截结果、浏览器端到端交互（真实执行，不 mock 掉被测逻辑）；
- **约定白盒断言**——把易漂移的工程约定固化为测试（依赖方向、文档存在、CI/部署 workflow 构成、
  版本同源），改错即红。代表：`featureBoundaries.test.mjs`、`bete33/bete34 AC` 套件。

## 运行方式

```bash
# 全量（含浏览器套件；基线见 README 标注）
npm test

# 统一门禁（lint / typecheck / test / build / prettier / no-!important，与 CI 同命令同序）
bash scripts/check.sh

# 覆盖率
npm run coverage

# 单文件（需要 register 钩子与 module-mocks 实验旗标，与 npm test 同参）
node --experimental-test-module-mocks --import ./tests/helpers/register.mjs \
  --test tests/integration/users.test.mjs
```

## Mock 在测试中的复用

- **node 侧**：`createMockServer(scenario)`（`src/mocks/server.ts`）在真实 HTTP 层拦截，
  与 dev / Demo 共用同一套 `src/mocks/handlers/`——测试不另写一份假数据。
- **场景**：`VITE_MSW_SCENARIO=success | delay | failure`（默认 `success`），失败/延迟场景
  用于错误态与竞态断言。
- **浏览器侧**：vite dev 里由应用自身启动 MSW（与真实使用一致），测试不注入额外 Mock 层。

## 浏览器套件（headless Chrome + CDP，零新增依赖）

- 入口 `tests/helpers/cdp-client.mjs`：`QaBrowser` 启动 headless Chrome
  （`DevToolsActivePort` 自动发现端口）、`openShellPage`（视口 → 导航 → 干净状态 →
  Shell/h1 就绪）、`captureScreenshot`（失败诊断物落盘）。
- **浏览器路径**：本机 Chrome 默认路径；`QA_CHROME_PATH` 可覆盖——
  CI（`.github/workflows/ci.yml`）注入 runner 预装的 `/usr/bin/google-chrome`。
- **端口分配**（单 vite dev 实例/套件，避免叠加启动成本）：5273/5274 shell-acceptance、
  5275 ui-regression、5276 playground、5277 products、5278 users、5279 critical-flows；
  截图采集脚本用 5290。浏览器套件缺失 Chrome 时**直接失败，不静默跳过**。
- **反 flaky 约定**：用例自建干净状态（清 localStorage 后重载），不共享可变状态；
  关键流程套件启动前等待对端套件退出（见 `critical-flows-browser.test.mjs` 文件头注释）。
- **失败诊断物**：断言失败即截图到 `test-results/**/*.png`（gitignore）并把路径写进错误信息。
- **README 截图采集**：`node scripts/capture-screenshots.mjs` 复用同一 harness，
  五页各截一张桌面视口 PNG 落 `docs/screenshots/`（提交入库）。

## 提交约定

- 新文件命名 `*.test.mjs`，放对应分层目录；**新行为必须带测试**（CLAUDE.md 规则 8/9）。
- 提交前跑 `bash scripts/check.sh` 全绿（Hooks 会强制检查）；CI（pull_request）执行同序步骤。
- 不编造测试结果：汇报以真实命令输出为准；未运行的必须明确说明。
- 拦截器是模块级全局副作用——测试必须逐例 `resetInterceptorState()` 复位
  （示例 `tests/api/interceptors.test.mjs` 的 beforeEach/afterEach）。

## 与 CI / 部署的关系

- **PR 门禁**：`.github/workflows/ci.yml`（pull_request → main）——
  `npm ci → lint → typecheck → test → build → prettier --check → no-!important`，
  与 `scripts/check.sh` 同命令同序；无任何 Secrets。
- **部署**：`.github/workflows/deploy.yml` 只构建发布（门禁在 PR 环节已完成），
  推 main 后产出 GitHub Pages artifact。
