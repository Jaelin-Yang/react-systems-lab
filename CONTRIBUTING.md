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

### 提交钩子（pre-commit 快检）

`npm install` 会经 `prepare` 脚本自动安装 husky 钩子（未安装时手动执行 `npm run prepare`）。每次 `git commit` 自动运行 `.husky/pre-commit`：

1. `npx lint-staged --no-stash` — 只检查**已暂存**的文件：`eslint --fix` + `prettier --write`（js/jsx/ts/tsx/mjs），`prettier --write`（json/md/css/less/yml/yaml）；
2. `npm run typecheck` — 全量 `tsc --noEmit`。

- 快检目标耗时 **< 10s**（lint 只跑 staged 文件，typecheck 增量约 4s）。
- **lint/typecheck 有错误时提交会被拒绝**——这是预期行为，修复错误后重新提交，不要绕过。
- 全量门禁 `bash scripts/check.sh`（lint + typecheck + test + build + prettier）**不在** pre-commit 里，由 Hooks / CI 执行；合并前必须本地跑通一次。
- 跳过规则：仅限紧急回滚、修正提交信息等元数据类操作可用 `git commit --no-verify`；**禁止**用它绕过真实的 lint/typecheck 错误，且跳过后必须手动补跑 `bash scripts/check.sh` 确认全绿。
- 钩子配置 `--no-stash`：本仓 worktree 与主检出共享同一份 git stash 列表，禁用 lint-staged 的备份暂存（提交前请整文件暂存，不做部分暂存）。
