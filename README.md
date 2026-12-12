# React Systems Lab

> Practical engineering patterns for scalable React applications.

一个面向中大型 React 应用的工程化实践项目，通过可运行、可测试、可解释的示例，探索架构设计、数据请求、性能优化、测试和前端工程最佳实践。

> **Status:** Personal learning project / open-source portfolio project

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

| 领域       | 选择                           |
| ---------- | ------------------------------ |
| UI 框架    | React + TypeScript             |
| 构建工具   | Vite                           |
| UI 组件    | Ant Design                     |
| 路由       | React Router                   |
| HTTP       | Axios                          |
| 服务端状态 | TanStack Query                 |
| 客户端状态 | Zustand                        |
| 表单       | React Hook Form + Zod          |
| Mock       | MSW                            |
| 测试       | Vitest + React Testing Library |
| 规范       | ESLint + Prettier              |

## 本地运行

```bash
# 安装依赖
npm install

# 启动开发服务器
npm run dev

# 生产构建 / 本地预览构建产物
npm run build
npm run preview

# 测试（node --test：组件 / 集成 / acceptance，覆盖 tests/ 全目录）
npm test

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
│   ├── app/           # 应用壳层：布局（ShellLayout / Sidebar / Header）与路由
│   ├── features/      # 页面（dashboard / users / products / playground / settings）
│   ├── components/    # 跨页面共享组件（9 个，见下「共享组件」）
│   ├── hooks/         # 通用 hooks
│   ├── styles/        # 全局样式与设计 token（tokens.css / global.css）
│   └── theme/         # Ant Design 主题配置
├── docs/              # UI 设计规范、线框与参考图
├── tests/             # 测试（node --test）
├── PROJECT_PLAN.md    # 完整执行计划（T00–T33）
└── CONTRIBUTING.md    # 贡献与协作约定
```

## 应用 Shell 与路由

五个页面共用统一应用壳层（`src/app/layouts/`）：固定 Sidebar（展开 220px / 折叠 64px，窄屏 <768px 收为 Drawer 导航）+ sticky Header（64px）+ 主内容区；未知路由有统一 404 页面。路由定义见 `src/app/router/index.tsx`，页面均为 `React.lazy` 分包：

| 路径          | 页面                   | 状态                                |
| ------------- | ---------------------- | ----------------------------------- |
| `/`           | Dashboard              | 占位容器（内容由 UI-04 实现）       |
| `/users`      | 用户管理               | 占位容器（UI-05）                   |
| `/products`   | 商品管理               | 占位容器（UI-06）                   |
| `/playground` | Engineering Playground | 占位容器（UI-07）                   |
| `/settings`   | 系统设置               | 占位容器（UI-08）                   |
| `*`           | 404 页面               | 已实现                              |
| `/tokens`     | 设计 Token 展示页      | 已实现（开发预览，不挂在 Shell 内） |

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

**接入方式**：

- 通过路径别名默认导出引入：`import PageHeader from '@/components/PageHeader/PageHeader';`（`@/*` → `src/*`）。
- 页面状态选型：首屏加载用 `PageLoading variant="page"`，局部刷新用 `variant="inline"`；无数据用 `EmptyState`（必给原因 + 操作）；请求失败用 `ErrorState`（`onRetry` 必填）。
- 每页标题区由 `PageHeader` 产生唯一 `h1`，页面内不要再写自己的 `h1`。
- `ShellLayout` 已用 `PageErrorBoundary` 包住路由 `Outlet`，页面无需自建错误边界。
- 状态色一律经 `StatusTag` 的 `tone` 映射，页面不得散写状态色值。

**接入示例**（可运行，摘自 `src/features/users/UsersPage.tsx`）：

```tsx
import { Button, Card, message } from 'antd';
import EmptyState from '@/components/EmptyState/EmptyState';
import PageHeader from '@/components/PageHeader/PageHeader';

function UsersPage() {
  return (
    <>
      <PageHeader title="用户管理" description="管理系统用户账号与权限状态" />
      <Card>
        <EmptyState
          title="暂无用户"
          reason="系统中还没有任何用户，可先创建第一个用户账号。"
          action={
            <Button
              type="primary"
              onClick={() => message.info('占位页面：新建用户表单由 UI-05 实现')}
            >
              新建用户
            </Button>
          }
        />
      </Card>
    </>
  );
}
```

更多组件级用法见 `tests/components/*.test.mjs`；接入集成测试见 `tests/integration/pageStates.test.mjs`。

## 文档

- [执行计划](./PROJECT_PLAN.md) — 分阶段任务、验收标准与架构约定
- `docs/` — UI 设计规范（`ui-design-spec.md`）、页面线框与参考图

## Roadmap

- `v0.1.0` — Engineering foundation：工程底座、请求层、Mock
- `v0.2.0` — Application architecture：路由、状态管理、业务演示页面
- `v0.3.0` — Performance lab：性能实验和报告
- `v0.4.0` — Quality engineering：测试、CI 和部署
- `v1.0.0` — Public release：文档完善、公开 Demo、稳定发布

## 贡献

见 [CONTRIBUTING.md](./CONTRIBUTING.md)。

## License

暂未设置。如需开源发布，将由项目所有者选择后补充。
