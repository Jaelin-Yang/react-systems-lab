# React Systems Lab --- 开源项目执行计划

> 一个面向中大型 React
> 应用的工程化实践项目，通过可运行、可测试、可解释的示例，展示前端架构、数据请求、性能优化、质量保障与工程自动化。
>
> **Repository:** `react-systems-lab`\
> **Working title:** React Systems Lab\
> **Tagline:** Practical engineering patterns for scalable React
> applications.\
> **Status:** Personal learning project / open-source portfolio project

---

## 0. 项目定位与边界

### 0.1 项目目标

本项目不是单纯的后台管理系统，也不是组件库，而是一个**可运行的 React
工程化实践平台**：

1.  用真实代码展示常见工程问题及解决方式。
2.  将工程能力做成可交互的演示页面，便于理解和验证。
3.  采用接近真实团队项目的目录组织、类型约束、错误处理、测试和 CI。
4.  每项关键实践都配有说明文档：问题是什么、为什么这样设计、有哪些替代方案、适用边界是什么。
5.  能作为公开 GitHub 项目持续维护，而不只是一次性面试 Demo。

### 0.2 非目标

第一版不做以下内容，避免范围失控：

- 不开发真实后端；使用 MSW 模拟 HTTP API。
- 不开发 AI 模型、Agent、RAG 或模型部署。
- 不做微前端、复杂 Monorepo、SSR/Next.js。
- 不自研 Axios、React Query、路由或状态管理库。
- 不追求"所有页面都很复杂"；重点是工程实践和可验证的技术实现。
- 不伪造性能数据、测试结果或线上经验。所有报告必须来自实际运行和测量。

### 0.3 项目完成后的展示内容

- 一个可运行的 React 工程化演示应用。
- 清晰的架构和目录设计。
- 请求层、服务端状态管理、错误处理、性能优化和测试实践。
- 可交互的 Engineering Playground。
- 单元测试、组件测试、CI 工作流。
- README、架构说明、技术决策记录和性能报告。
- GitHub Issues / Milestones 可追踪的任务拆分。

---

## 1. 推荐名称与品牌约定

### 首选名称

**React Systems Lab**

仓库名：`react-systems-lab`

一句话介绍：

> A practical React engineering playground for exploring scalable
> architecture, data fetching, performance optimization, testing, and
> frontend best practices.

中文介绍：

> 一个面向中大型 React
> 应用的工程化实践项目，通过可运行的示例探索架构设计、数据请求、性能优化、测试和前端工程最佳实践。

### 备选名称

| 名称                   | 仓库名                   | 风格                           |
| ---------------------- | ------------------------ | ------------------------------ |
| React Forge            | `react-forge`            | 简洁、有工具箱和构建体系的感觉 |
| React Scale            | `react-scale`            | 强调大型应用、扩展性和性能     |
| Frontend Foundry       | `frontend-foundry`       | 更广义，不局限于 React         |
| React Architecture Kit | `react-architecture-kit` | 直接强调架构实践               |
| React Playground Pro   | `react-playground-pro`   | 强调可交互演示                 |

正式创建仓库前，检查 GitHub 仓库名、npm
包名及相关商标是否冲突。本项目第一版不发布 npm 包，因此不需要为了 npm
命名提前设计包体系。

---

## 2. 技术栈与版本策略

采用稳定、主流、彼此兼容的版本。初始化时使用当时稳定版本，并提交
lockfile；不要在开发过程中无计划地升级依赖。

| 领域          | 选择                           | 用途                               |
| ------------- | ------------------------------ | ---------------------------------- |
| UI 框架       | React + TypeScript             | 应用基础                           |
| 构建工具      | Vite                           | 开发服务器、生产构建               |
| UI 组件       | Ant Design                     | 后台界面基础组件                   |
| 样式          | CSS Modules + Less             | 页面和组件样式隔离                 |
| 路由          | React Router                   | 页面路由和懒加载                   |
| HTTP          | Axios                          | 统一 HTTP 客户端                   |
| 服务端状态    | TanStack Query                 | 请求缓存、失效、重试、并发状态     |
| 客户端状态    | Zustand                        | 用户偏好、侧边栏、主题等客户端状态 |
| 表单          | React Hook Form + Zod          | 表单状态和运行时校验               |
| Mock          | MSW                            | 浏览器和测试环境 API Mock          |
| 图表          | ECharts                        | Dashboard 可视化                   |
| 虚拟列表      | TanStack Virtual               | 大数据量列表渲染                   |
| 单元/组件测试 | Vitest + React Testing Library | 逻辑和 UI 测试                     |
| 浏览器测试    | Playwright（后续阶段）         | 关键用户流程 E2E                   |
| 代码规范      | ESLint + Prettier              | 静态检查和格式化                   |
| Git Hooks     | Husky + lint-staged            | 提交前质量检查                     |
| CI            | GitHub Actions                 | 自动检查、测试和构建               |
| 部署          | GitHub Pages 或其他静态托管    | 在线 Demo                          |

### 技术边界约定

- 不同时引入 Redux 和 Zustand；第一版只使用 Zustand。
- TanStack Query 管理服务端数据，Zustand 管理客户端 UI 状态。
- Axios 负责 HTTP 传输层；TanStack Query 负责服务端状态生命周期。
- MSW 只负责模拟 API，不允许页面直接读取 Mock 数据文件。
- 表单使用 React Hook Form + Zod，不再额外引入同类表单库。
- 不为了"显得高级"而引入没有实际场景的抽象。

---

## 3. 产品功能与页面规划

应用采用浅色企业级 SaaS
后台视觉风格，重点是信息层级清晰、操作状态明确、示例结果可观察。

### 3.1 视觉规范

- 页面背景：`#F5F7FA`
- 主色：`#2563EB`
- 主文字：`#1F2937`
- 次级文字：`#6B7280`
- 卡片背景：`#FFFFFF`
- 分割线：`#E5E7EB`
- 成功：`#16A34A`
- 警告：`#F59E0B`
- 错误：`#DC2626`
- 侧边栏宽度：约 220px
- 顶部导航高度：约 64px
- 页面内容间距：约 24px
- 卡片圆角：约 8px

使用 Ant Design Design Token
统一主题，不要在每个页面随意覆盖组件默认样式。支持桌面端优先的响应式布局；窄屏下导航和表格应有合理降级。

### 3.2 页面结构

#### 页面 A：Dashboard

目标：展示应用概况，同时提供请求缓存、图表加载和页面性能示例。

功能： - 统计卡片：用户数、商品数、请求次数、错误次数。 -
趋势图表：模拟近 7/30 天数据。 - 最近活动列表。 -
加载、空数据、接口错误三种状态。 - 图表组件按需加载。 -
刷新数据按钮，观察 Query 缓存和失效行为。

验收： - 首屏有明确 Loading 状态。 - 请求失败有错误反馈和重试入口。 -
图表不应阻塞整个页面基础内容展示。 - 刷新后可观察缓存行为。

#### 页面 B：用户管理

目标：演示完整的数据请求和 CRUD 流程。

功能： - 用户分页列表。 - 搜索、筛选、排序。 - 新增、编辑、删除用户。 -
表单校验。 - 请求 Loading、错误和空状态。 - 搜索输入防抖。 -
翻页和筛选时正确更新 Query Key。 - 删除后精准失效相关缓存。 -
请求取消或过期响应处理。

验收： - 页面组件不得直接调用 Axios。 - API 调用统一通过 service
模块。 - 列表服务端状态由 TanStack Query 管理。 - 表单校验由 Zod schema
驱动。 - CRUD 后列表数据保持一致。

#### 页面 C：商品管理

目标：演示大数据量列表和渲染性能。

功能： - 商品列表、分类筛选、搜索。 - 商品详情抽屉或详情页。 -
模拟大量商品数据（例如 5,000 条以上）。 - 使用 TanStack Virtual
实现虚拟列表。 - 展示普通列表与虚拟列表的差异。 -
图片懒加载和图片失败占位。

验收： - 大数据量场景下 DOM 节点数量受到控制。 - 滚动和筛选行为正确。 -
虚拟列表高度、空状态和加载状态正常。 -
不得仅凭主观感觉宣称性能提升，需记录测量方式。

#### 页面 D：Engineering Playground（核心页面）

目标：把工程化知识做成可交互实验，作为项目最重要的展示页面。

建议分区：

1.  **请求并发实验**
    - 发起一组并发请求。
    - 展示请求数、成功数、失败数和耗时。
    - 支持设置并发数量和模拟延迟。
    - 对比无并发限制与有限并发策略（如实现了该策略）。
2.  **请求去重实验**
    - 连续触发相同请求。
    - 展示请求是否被合并或重复发出。
    - 清楚说明去重策略的边界，不要把 Query
      缓存误称为所有场景下的请求去重。
3.  **缓存实验**
    - 展示首次请求、缓存命中、数据过期和主动失效。
    - 可调整 staleTime / gcTime 等配置。
    - 展示 Query Devtools（仅开发环境）或自定义可视化信息。
4.  **失败重试实验**
    - 模拟 500、网络错误和超时。
    - 展示重试次数、退避策略和最终错误状态。
    - 提供重置实验入口。
5.  **重复渲染实验**
    - 使用 React Profiler 或计数器展示渲染次数。
    - 对比未优化和优化后的组件。
    - 演示 memo、useMemo、useCallback 的适用场景与无效使用场景。
    - 不把"渲染次数减少"直接等同于用户体验一定提升。
6.  **错误边界实验**
    - 提供触发子组件渲染异常的按钮。
    - 展示局部 Error Boundary fallback。
    - 提供恢复或重置入口。
    - 说明 Error Boundary 无法捕获所有异步错误和事件处理器错误。
7.  **图片加载实验**
    - 正常图片、慢加载图片、失效图片。
    - 展示占位、懒加载和错误兜底。

验收： - 每个实验都有操作说明、预期现象和原理说明。 -
每个实验可以独立重置，不污染其他实验状态。 -
错误和异常实验不得导致整个应用不可用。 -
展示的数据来自真实运行结果或明确标记的模拟数据。

#### 页面 E：系统设置

目标：演示客户端状态管理和表单配置。

功能： - 主题偏好。 - 侧边栏折叠状态。 - 表格密度等 UI 偏好。 - Zustand
管理客户端状态。 - localStorage 持久化。 - 设置表单使用 React Hook
Form + Zod。

验收： - 不将服务端列表数据放进 Zustand。 -
持久化数据有默认值和异常数据兜底。 - 页面刷新后偏好恢复。

---

## 4. 工程架构约定

建议初始目录如下，随着真实需求再调整，不要为了目录看起来复杂而提前拆分。

```text
react-systems-lab/
├── public/
├── src/
│   ├── app/
│   │   ├── providers/
│   │   ├── router/
│   │   └── layouts/
│   ├── components/
│   │   ├── ErrorBoundary/
│   │   ├── PageLoading/
│   │   ├── EmptyState/
│   │   └── VirtualTable/
│   ├── features/
│   │   ├── dashboard/
│   │   ├── users/
│   │   ├── products/
│   │   ├── playground/
│   │   └── settings/
│   ├── services/
│   │   ├── http/
│   │   ├── dashboard/
│   │   ├── users/
│   │   └── products/
│   ├── mocks/
│   │   ├── browser.ts
│   │   ├── handlers/
│   │   ├── data/
│   │   └── scenarios/
│   ├── stores/
│   ├── hooks/
│   ├── types/
│   ├── utils/
│   ├── styles/
│   └── main.tsx
├── tests/
├── docs/
├── .github/
│   └── workflows/
├── .env.example
├── README.md
├── CONTRIBUTING.md
├── LICENSE
├── package.json
├── vite.config.ts
└── tsconfig.json
```

### 架构规则

1.  页面组件不得直接调用 Axios。
2.  所有 HTTP 请求经过统一 HTTP Client。
3.  API endpoint 和数据转换放在 service 层。
4.  TanStack Query 管理服务端数据缓存和生命周期。
5.  Zustand 只存客户端全局状态。
6.  Mock 数据和业务页面代码分离。
7.  公共组件不得依赖具体业务页面。
8.  共享类型放在合理的 types 或 feature
    类型文件中，避免一个无限膨胀的全局 types 文件。
9.  页面必须考虑 Loading、Error、Empty、Success 状态。
10. 不要为了复用而过度抽象；先有两个以上真实使用场景，再考虑抽取通用能力。

---

## 5. API 与 Mock 设计

### 5.1 统一响应类型

根据项目需要定义统一响应类型，例如：

```ts
export interface ApiResponse<T> {
  code: number;
  message: string;
  data: T;
}

export interface PageResponse<T> {
  list: T[];
  page: number;
  pageSize: number;
  total: number;
}
```

注意：不要为了形式统一而强迫所有接口都返回完全相同的结构。若某些接口有合理差异，应在类型和文档中明确。

### 5.2 建议 Mock 接口

| Method | Endpoint               | 用途                 |
| ------ | ---------------------- | -------------------- |
| POST   | `/api/auth/login`      | 模拟登录             |
| GET    | `/api/auth/me`         | 当前用户信息         |
| GET    | `/api/dashboard/stats` | Dashboard 统计       |
| GET    | `/api/dashboard/trend` | 趋势数据             |
| GET    | `/api/users`           | 用户分页、搜索、筛选 |
| POST   | `/api/users`           | 新增用户             |
| GET    | `/api/users/:id`       | 用户详情             |
| PUT    | `/api/users/:id`       | 编辑用户             |
| DELETE | `/api/users/:id`       | 删除用户             |
| GET    | `/api/products`        | 商品列表和筛选       |
| GET    | `/api/products/:id`    | 商品详情             |

### 5.3 Mock 场景

至少覆盖： - 正常成功。 - HTTP 401。 - HTTP 403。 - HTTP 404。 - HTTP
500。 - 网络错误。 - 人为延迟。 - 空列表。 - 分页和筛选。 - 大数据量。 -
随机失败（仅实验场景）。 - 重复提交或慢响应。

Mock 处理器必须模拟 HTTP 行为，不允许页面通过 import Mock
数据文件来绕开请求层。

---

## 6. 分阶段任务清单（按顺序交给 Agent）

**执行规则：每次只让 Agent 做一个任务，验收通过后再开始下一个。**\
每个任务完成后提交 Git commit，或至少形成一个可回滚的检查点。

### Phase 0 --- 项目规划与仓库准备

#### T00：项目初始化前检查与技术方案

- 检查当前工作目录、Node.js 和包管理器版本。
- 确认是否已有代码，禁止覆盖用户已有文件。
- 给出依赖清单、目录结构和初始化步骤。
- 对关键依赖说明选择理由和替代方案。
- 等待用户确认后再创建项目。

验收： - 方案清晰且无重复技术栈。 - 没有擅自安装依赖或覆盖文件。 -
明确首版范围和暂不实现的内容。

#### T01：创建 GitHub 项目基础文件

创建： - `README.md` - `LICENSE`（先询问用户选择 MIT、Apache-2.0
等，不擅自决定） - `.gitignore` - `.editorconfig` - `.env.example` -
`CONTRIBUTING.md` - `docs/` 基础目录

验收： - README 包含项目定位、功能范围、技术栈和本地运行方式占位。 -
不提交真实密钥、个人 Token 或本地环境文件。 - License
由项目所有者明确确认。

### Phase 1 --- 工程初始化

#### T02：创建 React + TypeScript + Vite 项目

- 使用稳定版本 React、TypeScript、Vite。
- 配置开发和生产脚本。
- 配置路径别名。
- 配置 TypeScript 严格模式。
- 建立最小可运行入口。
- 提交 lockfile。

验收： - `npm run dev`（或所选包管理器对应命令）正常启动。 - TypeScript
检查通过。 - `npm run build` 成功。 - 不引入尚未使用的大量依赖。

#### T03：配置 ESLint、Prettier 和代码规范

- 配置 ESLint，覆盖 TypeScript、React Hooks 和基础可访问性规则。
- 配置 Prettier。
- 增加 lint、format、typecheck 脚本。
- 统一 import 和文件命名约定（如有必要）。

验收： - lint 能发现故意制造的规则错误。 - format 能格式化项目文件。 -
typecheck 独立运行成功。

#### T04：配置全局样式与 Ant Design 主题

- 建立全局 reset、基础字体和 CSS 变量。
- 使用 Ant Design Design Token 配置颜色、圆角、间距等。
- 配置 CSS Modules + Less。
- 建立基础 Button、Card、Typography 使用示例。

验收： - 页面视觉规范一致。 - 不依赖大量全局 `!important` 覆盖。 -
样式作用域清晰。

#### T05：配置 React Router 和应用布局

- 配置路由。
- 实现 Sidebar、Header、Main Content。
- 建立 5 个页面路由占位。
- 配置 404 页面。
- 为页面路由预留懒加载能力。

验收： - 页面导航正常。 - 刷新子路由不出现应用内 404（部署环境需有对应
fallback）。 - 布局在常见桌面尺寸下正常。

### Phase 2 --- 请求层与 Mock

#### T06：接入 MSW 和 Mock API 基础设施

- 安装并配置 MSW。
- 区分开发和测试环境启动方式。
- 建立 handlers、data、scenarios 目录。
- 创建基础成功、延迟、失败响应。
- 通过环境变量控制是否启用 Mock。

验收： - 浏览器 Network 面板能看到真实的模拟 HTTP 请求。 -
页面不直接导入 Mock 数据。 - Mock 可在测试环境复用。 -
生产环境默认不启动 Mock。

#### T07：设计统一 Axios HTTP Client

- 创建 Axios 实例。
- 配置 baseURL、timeout 和默认 headers。
- 统一响应解析。
- 统一错误对象和错误分类。
- 定义请求配置扩展类型。
- 明确业务错误与 HTTP 错误的处理边界。

验收： - 所有请求从统一 Client 发出。 - 成功响应和失败响应类型明确。 -
取消请求、超时、网络异常可区分。 - 不在 Client 中写入页面 UI 逻辑。

#### T08：实现请求与响应拦截器

- 请求拦截器支持 Token 注入扩展。
- 响应拦截器处理统一响应结构。
- 处理 401、403、500 等状态。
- 避免多个并发 401 触发重复登录跳转（如实现登录流程）。
- 错误信息不泄漏敏感数据。

验收： - 使用 Mock 验证不同状态码。 - 错误结构稳定且有类型。 -
不把所有异常都吞掉并返回空对象。

#### T09：实现请求取消与竞态处理

- 支持 AbortSignal / Axios signal。
- 搜索请求在新输入时取消旧请求，或使用 Query 的标准机制。
- 防止过期响应覆盖最新结果。
- 说明组件卸载和请求生命周期的关系。

验收： - 可在 Network 中观察取消行为。 -
快速输入时最终显示最新查询结果。 -
不出现取消请求被错误提示为普通业务失败的情况。

#### T10：接入 TanStack Query

- 配置 QueryClient。
- 设计默认 staleTime、gcTime、retry 等策略。
- 建立 Query Key 组织约定。
- 将列表和详情请求接入 useQuery。
- 将增删改接入 useMutation。
- 使用 invalidateQueries 精准失效缓存。

验收： - 页面不直接管理复杂服务端缓存状态。 - 搜索、分页、筛选对应正确
Query Key。 - CRUD 后数据一致。 - 能解释 Axios 与 TanStack Query
的职责区别。

#### T11：实现请求治理实验模块

- 并发请求展示。
- 请求去重或缓存命中展示。
- 重试和退避展示。
- 请求失败分类展示。
- 请求耗时统计。
- 可重置实验。

验收： - 实验可重复运行。 - 指标来源明确。 - 文档解释实现原理和边界。 -
不将缓存、去重、并发限制混为一谈。

### Phase 3 --- React 应用架构

#### T12：建立应用 Providers

- 封装 Router、QueryClient、Ant Design ConfigProvider、MSW 初始化等
  Provider。
- 明确 Provider 顺序和职责。
- 避免 main.tsx 堆积大量业务逻辑。

验收： - Provider 组合清晰。 - 开发和生产环境行为正确。 -
启动失败有清晰错误信息。

#### T13：建立 feature 模块组织

- 按 dashboard、users、products、playground、settings 拆分。
- 每个 feature 组织页面、组件、hooks、types。
- 约定 feature 间依赖方向。
- 避免所有文件都堆在 components 或 utils。

验收： - 模块边界清晰。 - 不产生循环依赖。 -
公共组件不反向依赖业务模块。

#### T14：建立全局客户端状态

- 使用 Zustand 管理主题、侧边栏、偏好设置等。
- 选择性持久化。
- 定义 store 的职责边界。
- 不把服务端列表和详情缓存搬进 Zustand。

验收： - 刷新后需要保留的设置能够恢复。 - localStorage
数据损坏时有默认值兜底。 - 能解释 Zustand 和 TanStack Query 的差异。

#### T15：建立通用页面状态组件

- PageLoading。
- EmptyState。
- ErrorState。
- PageErrorBoundary。
- 统一重试和返回操作。

验收： - 页面状态视觉一致。 - 错误信息对用户友好。 -
组件支持必要的自定义内容，不引入过度抽象。

#### T16：实现表单体系

- React Hook Form + Zod。
- 新增/编辑用户表单。
- 字段级校验、提交中状态、服务端错误提示。
- 防止重复提交。

验收： - 前端校验和类型定义一致。 - 提交失败时保留用户输入。 -
表单组件可测试。

### Phase 4 --- 业务演示页面

#### T17：实现 Dashboard

- 统计卡片、趋势图、活动列表。
- 接入 Mock API 和 Query。
- Loading、Error、Empty 状态。
- 图表懒加载。

验收： - 所有数据通过 service 获取。 -
图表加载失败不影响页面其他区域。 - 缓存刷新行为可验证。

#### T18：实现用户管理 CRUD

- 分页、搜索、筛选、排序。
- 新增、编辑、删除。
- 表单校验。
- Query 缓存更新和失效。

验收： - 完整 CRUD 流程可用。 - 搜索和分页不会展示错误数据。 -
操作反馈明确。

#### T19：实现商品管理与虚拟列表

- 商品筛选和详情。
- 生成足够规模的 Mock 数据。
- TanStack Virtual。
- 图片懒加载和失败占位。
- 普通列表与虚拟列表对比。

验收： - 大列表滚动可用。 - DOM 节点数明显受控。 -
性能对比有测量方法和运行环境说明。

#### T20：实现系统设置

- 主题偏好、侧栏状态、表格密度。
- Zustand + 持久化。
- RHF + Zod 设置表单。

验收： - 设置变更即时生效。 - 刷新后偏好按预期恢复。 -
异常存储数据有兜底。

### Phase 5 --- 性能优化实践

#### T21：路由级代码分割和懒加载

- 页面级 lazy import。
- Suspense fallback。
- 检查首屏依赖。
- 避免不必要的大型依赖进入首屏 chunk。

验收： - 生产构建产物中可观察到分包。 - 路由切换时加载状态正常。 -
有构建前后对比记录。

#### T22：组件渲染分析与优化

- 使用 React Profiler。
- 构造合理的重复渲染场景。
- 演示 React.memo、useMemo、useCallback。
- 识别 Context 更新导致的渲染扩散。
- 记录优化前后结果。

验收： - 每项优化都有明确问题和测量依据。 - 不进行无收益的 memo 化。 -
说明开发模式和生产模式测量差异。

#### T23：大数据量列表优化

- 完善虚拟列表。
- 优化筛选和排序计算。
- 必要时使用 deferred value 或其他合适机制。
- 对比普通列表和虚拟列表。

验收： - 滚动、筛选和空数据状态正确。 -
有明确数据量、设备和浏览器测试条件。 - 不编造性能提升比例。

#### T24：资源与构建优化

- 使用 Vite 构建分析工具（按需安装）。
- 检查 chunk 体积。
- 图表等重依赖按需加载。
- 图片尺寸和加载策略。
- 检查重复依赖和不必要 polyfill。

验收： - 提交构建分析记录。 - 每项优化说明收益和代价。 - 不为了追求极小
bundle 破坏代码可维护性。

#### T25：建立性能报告

报告至少包含： - 测试设备和浏览器。 - Node、依赖和构建环境。 -
测试页面和数据规模。 - 测量工具和步骤。 - 优化前后真实结果。 -
数据波动和限制。 - 尚未解决的问题。

验收： - 数据可以复现。 - 不把单次测量当成普遍结论。 -
不声称没有实际验证的线上收益。

### Phase 6 --- 测试与质量保障

#### T26：配置 Vitest 和 Testing Library

- 配置 jsdom。
- 建立测试 setup。
- 配置测试脚本和覆盖率脚本。
- 复用 MSW handlers。

验收： - 测试命令可运行。 - 测试环境不依赖真实网络。 -
测试数据和测试行为隔离。

#### T27：编写核心单元和组件测试

优先测试： - HTTP 错误转换。 - Query Key 工具函数（如有）。 - Zod
schema。 - 表单校验。 - 用户列表加载、失败和空状态。 - CRUD 操作反馈。 -
Error Boundary fallback。

验收： - 测试断言用户可观察行为，而非过度依赖内部实现。 - 不追求无意义的
100% 覆盖率。 - 关键分支有测试。

#### T28：配置 Playwright E2E（可放在第二个版本）

关键流程： - 打开 Dashboard。 - 搜索用户。 - 新增用户。 - 编辑用户。 -
删除用户。 - 修改系统偏好。 - 触发 Playground 实验。

验收： - E2E 在干净环境中可重复运行。 - 测试使用 Mock API。 -
失败时有截图或 trace 等诊断信息。

#### T29：配置 Husky 和 lint-staged

- 提交前执行必要的 lint、format 或相关检查。
- 避免提交钩子过慢。
- 提供跳过钩子的规则说明（仅特殊情况）。

验收： - 错误代码无法正常通过提交检查。 - 正常提交流程顺畅。 -
团队约定写入 CONTRIBUTING。

### Phase 7 --- CI、部署与开源发布

#### T30：配置 GitHub Actions CI

流水线： 1. 安装依赖（使用 lockfile）。 2. ESLint。 3. TypeScript 检查。
4. 单元/组件测试。 5. 生产构建。

验收： - Pull Request 自动执行。 - 失败步骤能明确定位。 - 不在 CI 中泄漏
Secrets。 - Node 版本和包管理器版本明确。

#### T31：部署在线 Demo

- 选择 GitHub Pages 或其他静态托管。
- 配置 Vite base path（如部署在子路径）。
- 配置 SPA 路由 fallback。
- 生产环境关闭 MSW，或明确通过安全的演示配置启用。
- 验证刷新子路由和静态资源路径。

验收： - 公开 URL 可访问。 - 页面刷新和路由跳转正常。 -
不暴露密钥或开发调试信息。

#### T32：完善 README 和项目文档

README 至少包含： - 项目介绍和目标。 - 在线 Demo（部署完成后添加）。 -
功能截图或 GIF（完成后添加）。 - 技术栈。 - 本地运行步骤。 -
项目结构。 - 架构概览。 - 测试和构建命令。 - Roadmap。 - 贡献方式。 -
License。

docs 建议： - `docs/architecture.md` - `docs/request-layer.md` -
`docs/server-state.md` - `docs/performance.md` - `docs/testing.md` -
`docs/decisions/`（重要技术决策记录）

验收： - 新用户能按 README 独立启动项目。 - 文档与实际代码一致。 -
不保留过期命令和未实现功能的虚假说明。

#### T33：开源发布前检查

- 检查密钥、个人信息和本地文件。
- 检查 License。
- 检查依赖漏洞和过期依赖。
- 检查 README、截图和 Demo。
- 检查 CI 状态。
- 标记 v0.1.0 或首个稳定里程碑。

验收： - 仓库可公开。 - 项目能从干净 clone 环境启动。 -
所有对外宣称的功能均已实现并验证。

---

## 7. Agent 协作总规则（每次任务都必须遵守）

将以下规则作为每个 Agent 任务的固定前缀：

```text
你是这个开源项目的资深 React + TypeScript 工程师和代码审查者。
项目名称：React Systems Lab。
目标：构建一个可公开维护的 React 工程化实践项目。

协作规则：
1. 一次只执行我明确指定的一个任务，不要擅自扩展到后续任务。
2. 开始前先检查现有目录、相关文件和 package.json，不要假设项目状态。
3. 先说明本任务目标、实现方案、涉及文件、依赖变化和风险；如果涉及架构调整，先等待我确认。
4. 不覆盖、不删除、不重写无关代码。
5. 遵循 React、TypeScript 和项目现有架构约定。
6. 不为抽象而抽象，不引入没有实际场景的依赖。
7. 不编造命令执行结果、测试结果、性能数据或功能完成状态。
8. 完成后实际运行适用的 lint、typecheck、test、build 命令，并逐项报告结果；未运行的必须明确说明。
9. 汇报修改文件、关键实现、依赖变化、验证结果、遗留问题。
10. 解释关键技术决策：为什么这样做、替代方案、适用场景、风险和常见面试追问。
11. 如果发现需求与现有架构冲突，先指出冲突和建议，不要私自大规模重构。
12. Mock 数据必须通过 MSW HTTP 请求访问，业务页面不得直接 import Mock 数据。
13. 不把 TanStack Query 和 Zustand 的职责混淆。
14. 不将演示项目包装成真实线上高并发经验。
15. 代码以可读、可维护、可测试为优先，不追求炫技。
```

### 每个任务的执行提示模板

```text
请执行 React Systems Lab 的任务 Txx：[任务名称]。

先检查当前项目状态，再按 Agent 协作规则执行。
第一步先给我：
1. 当前状态检查结果；
2. 本任务的实现方案；
3. 预计修改/新增文件；
4. 依赖变化；
5. 风险和验收方式。

如果任务涉及架构调整或新增依赖，先等待我确认。
确认后再实施。完成后运行适用的检查命令，并报告真实结果。
不要提前实现后续任务。
```

---

## 8. 推荐开发节奏

建议每天投入约 3--4
小时，按理解和验收进度调整。不要为了赶日期跳过理解和测试。

| 周期    | 任务范围 | 目标                               |
| ------- | -------- | ---------------------------------- |
| 第 1 周 | T00--T10 | 工程初始化、Mock、Axios、Query     |
| 第 2 周 | T11--T20 | 请求实验、React 架构和业务演示页面 |
| 第 3 周 | T21--T25 | 性能优化和真实测量                 |
| 第 4 周 | T26--T33 | 测试、CI、部署和开源文档           |

这是参考节奏，不是必须在 28
天内完成的承诺。遇到不理解的工程概念，应先通过小实验弄懂，再让 Agent
继续。

---

## 9. 学习与面试复盘要求

每完成一个重要任务，自己回答以下问题，并写进 `docs/` 或个人复盘笔记：

1.  这个问题在真实项目中为什么会出现？
2.  不处理会有什么后果？
3.  当前实现解决了什么问题？
4.  为什么选择这个方案，而不是其他方案？
5.  方案的代价和局限是什么？
6.  如何验证它确实有效？
7.  面试官继续追问实现细节时，我能否脱离 AI 独立解释？

重点掌握： - Axios 实例、拦截器、错误分类、取消请求。 - TanStack Query
的 Query Key、缓存、失效、重试和并发行为。 - Zustand
与服务端状态的边界。 - React 渲染机制、Profiler、memo 的适用条件。 -
Vite 开发和生产构建、代码分割、chunk 分析。 -
虚拟列表的原理和适用场景。 - Error Boundary 的能力边界。 -
Vitest、Testing Library、MSW 的测试协作方式。 - CI 中
lint、typecheck、test、build 的作用。

**重要：Agent 生成的代码不等于你的能力。**
每个核心模块至少亲自阅读、修改和解释一次。面试中如实说明这是个人工程化实践项目，不将其描述为已经在生产环境验证过的方案。

---

## 10. 第一条实际执行指令

建议现在只开始 T00，不要一次性让 Agent 创建所有页面和功能。

```text
请开始 React Systems Lab 的 T00：项目初始化前检查与技术方案。

先检查当前工作目录、Node.js、包管理器版本以及是否存在已有项目文件。
不要创建文件，不要安装依赖，不要覆盖任何内容。

请输出：
1. 当前环境和目录状态；
2. 推荐的稳定依赖及版本选择原则；
3. 初始目录结构；
4. 初始化命令；
5. TypeScript、Vite、ESLint、Prettier 的配置规划；
6. 本阶段验收命令；
7. 可能的兼容性风险。

等待我确认后再进行下一步。
```

**建议的 GitHub 里程碑：**

- `v0.1.0` --- Engineering foundation：工程底座、请求层、Mock。
- `v0.2.0` --- Application
  architecture：路由、状态管理、业务演示页面。
- `v0.3.0` --- Performance lab：性能实验和报告。
- `v0.4.0` --- Quality engineering：测试、CI 和部署。
- `v1.0.0` --- Public release：文档完善、公开 Demo、稳定发布。

---

## 11. 完成标准

项目不以"页面数量"作为完成标准。达到以下条件，才算有较好的开源展示价值：

- [ ] 能从干净环境安装、启动和构建。
- [ ] 项目架构清晰，模块职责明确。
- [ ] Axios 请求层有统一配置、错误处理和取消能力。
- [ ] TanStack Query 正确管理服务端数据。
- [ ] Zustand 只承担客户端状态职责。
- [ ] MSW 覆盖主要成功和失败场景。
- [ ] 有可交互的请求和性能实验。
- [ ] 有真实的大数据量列表和虚拟滚动示例。
- [ ] 有关键单元/组件测试。
- [ ] CI 能自动执行 lint、typecheck、test 和 build。
- [ ] README 和架构文档可帮助陌生开发者理解项目。
- [ ] 性能报告可复现，不包含编造数据。
- [ ] 能独立讲清楚关键技术方案、取舍和局限。

**最终原则：做一个规模可控、实现扎实、解释清楚、能持续迭代的开源项目，而不是一个功能很多但自己无法讲明白的
AI 生成项目。**
