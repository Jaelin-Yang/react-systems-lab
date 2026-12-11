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
```

> 占位：完整运行步骤将在工程初始化（T02）完成后补充。

## 项目结构

```text
react-systems-lab/
├── src/               # 应用源码
├── docs/              # 架构与技术决策文档
├── tests/             # 测试（后续阶段）
├── .github/workflows/ # CI（后续阶段）
├── PROJECT_PLAN.md    # 完整执行计划（T00–T33）
└── CONTRIBUTING.md    # 贡献与协作约定
```

## 文档

- [执行计划](./PROJECT_PLAN.md) — 分阶段任务、验收标准与架构约定
- `docs/` — 架构说明、技术决策记录（逐步补充）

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
