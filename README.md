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

# 测试（node --test：acceptance + shell-acceptance）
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
│   ├── components/    # 跨页面共享组件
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
