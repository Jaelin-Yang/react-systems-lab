# Contributing

感谢关注 React Systems Lab。本项目目前为个人学习与作品集项目，暂不接受外部贡献；以下约定用于规范 AI Agent 与本人的开发协作。

## 开发流程

1. 一次只做一个任务（任务编号见 [PROJECT_PLAN.md](./PROJECT_PLAN.md) 的 T00–T33）。
2. 任务开始前先检查现有目录、`package.json` 和相关文件，不假设项目状态。
3. 任务完成后运行适用的检查命令，并如实报告结果：

   ```bash
   npm run lint        # 静态检查
   npm run typecheck   # TypeScript 检查
   npm run test        # 单元/组件测试（测试阶段启用）
   npm run build       # 生产构建
   ```

4. 每个任务完成后提交一个可回滚的 Git commit。

## 代码约定

- 页面组件不得直接调用 Axios；HTTP 请求统一经过 service 层和 HTTP Client。
- Mock 数据必须通过 MSW HTTP 请求访问，业务页面不得直接 import Mock 数据。
- TanStack Query 管理服务端状态，Zustand 只管理客户端状态，二者职责不混淆。
- 不编造测试结果、性能数据或功能完成状态。
- 不为抽象而抽象，不引入没有实际场景的依赖。

## 提交规范

- Commit message 简明描述改动内容。
- 不提交真实密钥、个人 Token 或本地环境文件（`.env` 已被忽略，只提交 `.env.example`）。
