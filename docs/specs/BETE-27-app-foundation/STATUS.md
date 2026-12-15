# BETE-27-app-foundation STATUS

```text
state: ready（T12、T13 完成）
branch: feat/app-foundation
done: T12 Providers 组合（AppProviders 顺序封装 + main.tsx 仅组合 + MSW 懒加载迁入 providers/initMsw + 启动失败兜底）；T13 feature 模块组织 — git mv products/queries.ts → products/hooks/（3 处引用同步）、docs/feature-boundaries.md 成文依赖方向（features → api/components/hooks 单向、feature 互禁、公共层不反向）、tests/integration/featureBoundaries.test.mjs 真实执行环检测 + 方向断言（5/5）；两阶段 check.sh 均 ALL PASS
next: T14 Zustand 全局状态 — prefsStore（三 legacy key 自定义 persist 兜底 + sidebarCollapsed null 语义）+ SettingsPage/ShellLayout 迁移 + 陈旧结构断言按裁定更新
```
