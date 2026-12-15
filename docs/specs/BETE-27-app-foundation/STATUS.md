# BETE-27-app-foundation STATUS

```text
state: ready（T12、T13、T14 完成）
branch: feat/app-foundation
done: T12 Providers 组合（AppProviders 顺序封装 + main.tsx 仅组合 + MSW 懒加载迁入 providers/initMsw + 启动失败兜底）；T13 feature 模块组织 — git mv products/queries.ts → products/hooks/（3 处引用同步）、docs/feature-boundaries.md 成文依赖方向（features → api/components/hooks 单向、feature 互禁、公共层不反向）、tests/integration/featureBoundaries.test.mjs 真实执行环检测 + 方向断言（5/5）；T14 Zustand 全局状态 — src/stores/prefsStore.ts（zustand@5 persist 自定义 PersistStorage 适配器把单份快照拆写/聚合读回三个 legacy 纯字符串键，键名与值格式与迁移前逐字节一致；sidebarCollapsed null=未设置保留 ShellLayout `?? isTablet` 回落；sanitizePrefsSnapshot 类型收窄兜底）、SettingsPage/ShellLayout 迁移（src/ 内 rsl: 字面量与 localStorage 直接读写清零，裁定 2）、tests/integration/prefsStore.test.mjs 5 项（损坏兜底 / sanitize 直驱 / 未设置语义 / 三键清零 grep / 服务端数据双向隔离），陈旧结构断言按裁定更新（settings.test Zustand-ban 移除、shell-acceptance localStorage→store）；三阶段 check.sh 均 ALL PASS
next: T16 表单体系 — react-hook-form + zod（createUserFormSchema 唯一性排除自身 + 显式错误文案）迁移 UserFormModal（antd Form 仅布局、Controller 逐字段、mode onChange），schema 单测 + users SSR/浏览器回归
```
