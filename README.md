# React Systems Lab

> Practical engineering patterns for scalable React applications.

一个面向中大型 React 应用的工程化实践项目，通过可运行、可测试、可解释的示例，探索架构设计、数据请求、性能优化、测试和前端工程最佳实践。

> **Status:** Personal learning project / open-source portfolio project

## 在线 Demo

**https://jaelin-yang.github.io/react-systems-lab/** —— GitHub Pages 部署（子路径 `/react-systems-lab/`，
`.github/workflows/deploy.yml` 自动发布）。生产构建经 `VITE_ENABLE_MSW=true` 启用 MSW Mock，
无需后端即可完整体验（mock 数据随包公开、无任何密钥）。

截图（桌面 1440×900，`node scripts/capture-screenshots.mjs` 采集，入库于 `docs/screenshots/`）：

| Dashboard                                    | 用户管理                                |
| -------------------------------------------- | --------------------------------------- |
| ![Dashboard](docs/screenshots/dashboard.png) | ![用户管理](docs/screenshots/users.png) |

| 商品管理                                   | Engineering Playground                         | 系统设置                                   |
| ------------------------------------------ | ---------------------------------------------- | ------------------------------------------ |
| ![商品管理](docs/screenshots/products.png) | ![Playground](docs/screenshots/playground.png) | ![系统设置](docs/screenshots/settings.png) |

## 项目定位

React Systems Lab 不是后台管理系统，也不是组件库，而是一个**可运行的 React 工程化实践平台**：

- 用真实代码展示常见工程问题及解决方式
- 将工程能力做成可交互的演示页面（Engineering Playground）
- 接近真实团队项目的目录组织、类型约束、错误处理、测试和 CI
- 每项关键实践都配有说明文档：问题是什么、为什么这样设计、替代方案是什么

### 非目标（第一版）

- 不开发真实后端，使用 MSW 模拟 HTTP API
- 不做微前端、Monorepo、SSR/Next.js
- 不自研 Axios、React Query、路由或状态管理库

## 技术栈

| 领域       | 选择                                                            |
| ---------- | --------------------------------------------------------------- |
| UI 框架    | React + TypeScript                                              |
| 构建工具   | Vite                                                            |
| UI 组件    | Ant Design                                                      |
| 路由       | React Router                                                    |
| HTTP       | Axios                                                           |
| 服务端状态 | TanStack Query                                                  |
| 客户端状态 | Zustand                                                         |
| 表单       | React Hook Form + Zod（`zodResolver` 经 `@hookform/resolvers`） |
| 图表       | ECharts（`echarts/core` 按需注册，趋势图独立 chunk 懒加载）     |
| 虚拟列表   | TanStack Virtual（`useVirtualizer`）                            |
| Mock       | MSW                                                             |
| 测试       | node:test（`node --test`，SSR 断言，零测试框架依赖）            |
| 规范       | ESLint + Prettier                                               |

## 本地运行

```bash
# 安装依赖
npm install

# 启动开发服务器
npm run dev

# 生产构建 / 本地预览构建产物
npm run build
npm run preview

# 测试（node --test：组件 / 集成 / acceptance / 浏览器套件，覆盖 tests/ 全目录；当前基线 289 项）
npm test

# 统一门禁（lint / typecheck / test / build / prettier / no-!important 一次跑完）
bash scripts/check.sh

# 代码检查 / 类型检查
npm run lint
npm run typecheck

# 代码格式化（写入）/ 仅检查
npm run format
npx prettier --check .
```

## 项目结构

```text
react-systems-lab/
├── src/
│   ├── app/           # 应用壳层：布局与路由 + providers（Provider 组合 / 启动兜底 / MSW 初始化）
│   ├── api/           # 统一请求层：Axios Client / 错误模型 / 拦截器（见下「请求层与 Mock」）
│   ├── features/      # 页面（dashboard / users / products / playground / settings）
│   ├── components/    # 跨页面共享组件（13 个，见下「共享组件」）
│   ├── hooks/         # 通用 hooks
│   ├── mocks/         # MSW Mock：handlers / data / scenarios（仅经 HTTP 暴露）
│   ├── stores/        # Zustand 全局偏好 store（prefsStore，三键持久化）
│   ├── styles/        # 全局样式与设计 token（tokens.css / global.css）
│   └── theme/         # Ant Design 主题配置
├── docs/              # 设计规范、线框与参考图 + 请求治理 / Query Key 约定
├── scripts/           # check.sh 统一门禁、verify-theme.ts 主题校验、watchdog.sh/nudge.sh 协作看门狗
├── tests/             # 测试（node --test）
├── PROJECT_PLAN.md    # 完整执行计划（T00–T33）
└── CONTRIBUTING.md    # 贡献与协作约定
```

## 架构概览

分层单向依赖（组装层 `app` → 业务 `features` → 共享层 `api`/`components`/`hooks`），
由 `tests/integration/featureBoundaries.test.mjs` 在每次测试中强制：

```text
main.tsx ─→ AppProviders（antd 主题 → Query 单例 → 启动兜底 → 路由）
              ├─ initDevMsw()：MSW 启动（dev 默认；生产仅 VITE_ENABLE_MSW=true，裁定 3a）
              └─ router（basename 取 BASE_URL，页面全部 React.lazy 分包）
                   └─ ShellLayout ─→ features/<page>（Page 容器 → hooks/queries → api service）
                        └─ Axios 单例（mswReady 门闩 → 拦截器信封解析 / 错误归一）
                             └─ MSW Service Worker（dev / Demo）或真实网络
```

- **状态分工**：服务端数据进 TanStack Query（缓存策略显式写死于 `src/api/queryClient.ts`）；
  UI 偏好进 Zustand `prefsStore`（持久化）；表单本地态在 React Hook Form —— 三者不混写
  （CLAUDE.md 规则 13，`prefsStore.test.mjs` 双向断言）。
- **Mock 边界**：业务数据只经 MSW HTTP 暴露，禁止直接 import `src/mocks/data/`
  （`tests/mocks/isolation.test.mjs` 断言）。
- 完整说明（启动链路、请求链路、目录职责）见 [docs/architecture.md](./docs/architecture.md)；
  测试分层与浏览器套件见 [docs/testing.md](./docs/testing.md)。

## 应用 Shell 与路由

五个页面共用统一应用壳层（`src/app/layouts/`）：固定 Sidebar（展开 220px / 折叠 64px，窄屏 <768px 收为 Drawer 导航）+ sticky Header（64px）+ 主内容区；未知路由有统一 404 页面。路由定义见 `src/app/router/index.tsx`，页面均为 `React.lazy` 分包：

| 路径          | 页面                   | 状态                                                                                  |
| ------------- | ---------------------- | ------------------------------------------------------------------------------------- |
| `/`           | Dashboard              | 已实现（真实 API + ECharts 趋势图懒加载；统计/活动失败 → 内容区 `ErrorState` 含重试） |
| `/users`      | 用户管理               | 已实现（列表查询 + 增删改 CRUD + 跨页重名预检）                                       |
| `/products`   | 商品管理               | 已实现（5,284 条种子数据 + 虚拟列表）                                                 |
| `/playground` | Engineering Playground | 已实现（请求治理实验工作区）                                                          |
| `/settings`   | 系统设置               | 已实现（RHF + Zod 偏好表单，改动即生效）                                              |
| `*`           | 404 页面               | 已实现                                                                                |
| `/tokens`     | 设计 Token 展示页      | 已实现（开发预览，不挂在 Shell 内）                                                   |

## 共享组件

五个页面共用的 UI 模式与状态组件位于 `src/components/`（规格依据 `docs/ui-design-spec.md` §5，每组件带显式 `XxxProps` 类型与组件测试 `tests/components/*.test.mjs`）。组件不依赖任何页面 / 业务 Feature，仅可引用共享层（如 `@/hooks/useMediaQuery`）。

| 组件                | 用途                                                                                               | 主要 Props                                                                                                                  |
| ------------------- | -------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `PageHeader`        | 页头：页面**唯一 h1** + 描述 + 操作区（主操作在前）                                                | `title`、`description?`、`actions?`                                                                                         |
| `PageLoading`       | 加载态：`page`（首屏骨架 Skeleton）/ `inline`（局部刷新 Spin，不整页闪烁）                         | `variant?: 'page' \| 'inline'`、`label?`                                                                                    |
| `EmptyState`        | 空态：图标 + 标题 + 原因说明 + 下一步操作入口                                                      | `title`、`reason?`、`action?`、`icon?`                                                                                      |
| `ErrorState`        | 错误态：人话摘要 + 可折叠技术细节 + **重试按钮恒在**（`role="alert"`）                             | `title`、`description?`、`detail?`、`onRetry`（必填）                                                                       |
| `PageErrorBoundary` | 路由级错误边界：子树渲染抛错时隔离当前路由，兜底 `ErrorState` + 重试                               | `children`、`fallback?`                                                                                                     |
| `StatusTag`         | 状态标签：spec §2.2 语义色映射（`statusTone.ts` 集中管理），必带文字                               | `tone: 'success' \| 'warning' \| 'error' \| 'info' \| 'default'`、`children: string`                                        |
| `ConfirmDialog`     | 危险操作确认框：默认焦点在取消；提交中确认 loading 且关闭入口禁用；失败在框内报错**不关闭**        | `open`、`title`、`description?`、`confirmText?`、`cancelText?`、`danger?`、`submitting?`、`error?`、`onConfirm`、`onCancel` |
| `FilterToolbar`     | 筛选工具条：[控件…][搜索][重置] ……「共 N 条」（`aria-live` 播报）                                  | `children`、`onSearch?`、`onReset?`、`total?`                                                                               |
| `DetailDrawer`      | 详情抽屉：标题 + 状态 Tag + 两列描述列表 + 底部（关闭 / 编辑）；桌面 480px / 平板 420px / 移动全宽 | `open`、`title`、`status?`、`items: DetailItem[]`（`{ label, value }`）、`onClose`、`onEdit?`                               |
| `StatCard`          | 统计卡：40×40 语义图标块 + 指标名 / 数值（tabular）/ 可选趋势；卡片默认不可点                      | `label`、`value`、`icon`、`tone`、`trend?: { direction, percent, tone }`                                                    |
| `TrendBadge`        | 趋势徽标：色 + ▲/▼ + 百分比三重提示（非颜色唯一提示，方向有 sr-only 播报）                         | `direction: 'up' \| 'down'`、`percent`、`tone: 'success' \| 'error' \| 'default'`                                           |
| `CodeBlock`         | 深色代码 / 日志面板：内置复制按钮；纯文本或日志行（时间 + 级别前缀 + 正文）                        | `title?`、`actions?`、`content?` 与 `lines?: CodeBlockLine[]`（互斥）、`height?`、`emptyText?`                              |
| `ResultPanel`       | 实验结果面板：状态徽标 + 指标行 + 可视化区（时间线 / 图片栅格）                                    | `title?`、`status?: { label, tone }`、`metrics?: ResultMetric[]`、`children?`、`emptyText?`                                 |

**接入方式**：

- 通过路径别名默认导出引入：`import PageHeader from '@/components/PageHeader/PageHeader';`（`@/*` → `src/*`）。
- 页面状态选型：首屏加载用 `PageLoading variant="page"`，局部刷新用 `variant="inline"`；无数据用 `EmptyState`（必给原因 + 操作）；请求失败用 `ErrorState`（`onRetry` 必填）。
- 翻页 / 筛选换 Query Key 时用 `placeholderData: keepPreviousData` 保留上一结果顶位（`src/features/products/hooks/queries.ts` 另按 `pageSize` 守卫：跨分页规格的切换仍回退骨架），避免整页骨架闪烁，对应 L2 §5.3「超过 300ms 才上 Loading」。
- 每页标题区由 `PageHeader` 产生唯一 `h1`，页面内不要再写自己的 `h1`。
- `ShellLayout` 已用 `PageErrorBoundary` 包住路由 `Outlet`，页面无需自建错误边界。
- 状态色一律经 `StatusTag` 的 `tone` 映射，页面不得散写状态色值。

**接入示例**（节选，摘自 `src/features/users/UsersView.tsx`；页面采用容器 / 展示层分工 —— 容器 `UsersPage.tsx` 经 `hooks/queries.ts` → `src/api/users.ts` 走 service → MSW HTTP → Query，展示层只收 props）：

```tsx
// 页头：页面唯一 h1，主操作（primary）在前
<PageHeader
  title="用户管理"
  description="管理系统用户账号与权限状态"
  actions={
    <Button type="primary" onClick={onCreate}>
      新增用户
    </Button>
  }
/>;

// 表格空态（Table 的 locale.emptyText）：带筛选与不带筛选两种文案
const emptyText = hasFilters ? (
  <EmptyState
    title="无匹配用户"
    reason="当前筛选条件下没有用户，可清除条件后重新查看。"
    action={<Button onClick={onClearFilters}>清除筛选</Button>}
  />
) : (
  <EmptyState
    title="暂无用户"
    reason="系统中还没有任何用户，可先创建第一个用户账号。"
    action={
      <Button type="primary" onClick={onCreate}>
        新建用户
      </Button>
    }
  />
);
```

完整页面（加载骨架 / 错误重试 / 筛选工具条 / 表格 / 弹窗 / 抽屉 / 确认框的组合）见 `src/features/users/UsersView.tsx`。更多组件级用法见 `tests/components/*.test.mjs`；接入集成测试见 `tests/integration/pageStates.test.mjs`。

## 请求层与 Mock

请求层（T06–T08）已就位：MSW 模拟 HTTP + 统一 Axios Client + 请求/响应拦截器。业务代码只经 `src/api` 发请求；Mock 数据只经 MSW HTTP 暴露，页面不得直接 import `src/mocks/data/`（CLAUDE.md 规则 12）。

### Mock（MSW）

- **启动**：dev 下自动注册 Service Worker（`src/mocks/start.ts`），启动后按 `VITE_API_BASE_URL` 探测 `GET /api/health`，Network 面板立即可见模拟请求；生产构建默认不启动，仅 `VITE_ENABLE_MSW=true` 显式启用（GitHub Pages Demo 构建注入，mock 数据随包公开、无密钥）。
- **开关 / 场景**（环境变量）：
  - `VITE_ENABLE_MSW=false` — 任何环境显式关闭 Mock；
  - `VITE_ENABLE_MSW=true` — 生产构建显式开启（演示口径，裁定 3a；`.env.example` 有注释说明）；
  - `VITE_MSW_SCENARIO=success | delay | failure` — 切换基础响应场景（默认 `success`，非法值回落 `success`）；
  - `VITE_API_BASE_URL` — Client 的 baseURL（默认空 = 同源请求；子路径部署须含子路径前缀，使请求落在 Service Worker scope 内）；
  - `VITE_BASE` — 构建 base 子路径（默认 `/`；`deploy.yml` 注入 `/react-systems-lab/`，与 `vite.config.ts` 同源）。
- **目录**：`src/mocks/handlers/`（路由）、`src/mocks/data/`（固定数据，禁止业务直引）、`src/mocks/scenarios/`（场景解析）。
- **测试复用**：node 测试经 `createMockServer(scenario)` 拦截真实 HTTP，与 dev 共用同一套 handlers（`src/mocks/server.ts`），示例见 `tests/api/client.test.mjs`。

### 统一 Client

所有请求经 `src/api/client.ts` 的同一 Axios 实例发出（baseURL / timeout 10s / 默认 JSON headers 集中配置），响应统一为信封 `{ code, message?, data }`：

```ts
import { get, post } from '@/api/client';
import { ApiError } from '@/api/errors';

interface HealthPayload {
  status: 'up';
  service: string;
  version: string;
  mock: true;
}

// 成功：返回信封 data（code === 'OK'）
const health = await get<HealthPayload>('/api/health');

// 失败：抛结构化 ApiError，原始错误保留在 cause
try {
  await post('/api/things', { data: { name: 'demo' } });
} catch (err) {
  if (err instanceof ApiError) {
    // kind: 'business' | 'http' | 'token' | 'timeout' | 'network' | 'cancel'
    console.error(err.kind, err.status, err.code);
  }
}
```

- **错误模型**（`src/api/errors.ts`）：`business`（2xx 但信封 code 非成功码）/ `http`（非 2xx）/ `token`（Token 注入扩展点抛错，请求未发出）/ `timeout` / `network` / `cancel`（传输层三类可区分）；不吞异常、不返回空对象。
- **请求扩展**（`src/api/types.ts`）：`skipParse` 跳过信封解析原样返回；`skipAuth` 跳过 Token 注入（公开接口）。
- Client 内无任何页面 UI 逻辑；跳转/提示由上层注册的钩子负责。

### 拦截器扩展点

```ts
import {
  setTokenProvider,
  setUnauthorizedHandler,
  setForbiddenHandler,
  setServerErrorHandler,
  resetInterceptorState,
} from '@/api/interceptors';

// 会话层注入 Token 来源（无 Token 时行为正常；provider 抛出 → ApiError kind='token'）
setTokenProvider(() => localStorage.getItem('token'));

// 401 / 403 / ≥500 横切钩子；并发 401 只触发一次（闩锁，任一 2xx 复位）
setUnauthorizedHandler(() => {
  /* 跳转登录 */
});
```

- 拦截器是模块级全局副作用：**测试必须逐例调用 `resetInterceptorState()` 复位**（示例见 `tests/api/interceptors.test.mjs` 的 `beforeEach` / `afterEach`）。
- 错误信息不含敏感数据（钩子异常在 dev 仅 `console.warn` 一条 `err.message`，生产不输出）。

## 文档

- [执行计划](./PROJECT_PLAN.md) — 分阶段任务、验收标准与架构约定
- `docs/` — 设计与工程约定文档（完整索引见 [docs/README.md](./docs/README.md)）：
  - [architecture.md](./docs/architecture.md) — 架构总览：分层、启动/请求链路、状态分工、Mock 边界、路由与分包
  - [testing.md](./docs/testing.md) — 测试说明：node:test 分层、运行方式、Mock 复用、浏览器套件与提交约定
  - [ui-design-spec.md](./docs/ui-design-spec.md) — UI 设计规范（配套页面线框与参考图 `ui-page-wireframes.md` / `ui-reference/`）
  - [request-governance.md](./docs/request-governance.md) — 请求治理实验原理与边界：缓存 / 去重 / 并发限制三方区分、指标来源与本地模拟边界
  - [query-key-convention.md](./docs/query-key-convention.md) — TanStack Query Key 组织约定（结构、参数进 Key、失效范围）
  - [feature-boundaries.md](./docs/feature-boundaries.md) — Feature 边界与依赖方向约定（单向依赖，由 `featureBoundaries.test.mjs` 测试强制）
  - [performance-report.md](./docs/performance-report.md) — 性能报告：首屏/分包体积、Profiler 渲染测量、筛选链路先测后改、构建分析与波动限制（每条数据附复现步骤）

## Roadmap

- `v0.1.0` — Engineering foundation：工程底座、请求层、Mock
- `v0.2.0` — Application architecture：路由、状态管理、业务演示页面
- `v0.3.0` — Performance lab：性能实验和[报告](./docs/performance-report.md)
- `v0.4.0` — Quality engineering：测试、CI 和部署
- `v1.0.0` — Public release：文档完善、公开 Demo、稳定发布

## 贡献

见 [CONTRIBUTING.md](./CONTRIBUTING.md)。

## License

[MIT](./LICENSE) © 2026 Jaelin-Yang
