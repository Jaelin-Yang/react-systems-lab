# BETE-27-app-foundation STATUS

```text
state: ready（T12、T13、T14、T16 全部完成）
branch: feat/app-foundation
done: T12 Providers 组合（AppProviders 顺序封装 + main.tsx 仅组合 + MSW 懒加载迁入 providers/initMsw + 启动失败兜底）；T13 feature 模块组织 — git mv products/queries.ts → products/hooks/、docs/feature-boundaries.md 依赖方向成文、featureBoundaries.test.mjs 环检测 + 方向断言；T14 Zustand 全局状态 — src/stores/prefsStore.ts（zustand@5 persist 自定义适配器单快照 ↔ 三 legacy 纯字符串键逐字节一致、sidebarCollapsed null=未设置、sanitize 兜底、三键直接读写 src/ 清零）+ SettingsPage/ShellLayout 迁移 + prefsStore.test.mjs 5 项；T16 表单体系 — react-hook-form@7 + zod@4 + @hookform/resolvers 整体替换 UserFormModal（userFormSchema.ts createUserFormSchema 唯一校验源、错误文案与迁移前 antd rules 逐字对齐、z.infer 推导 UserFormValues、RHF Controller 逐字段、mode onChange、antd Form 仅布局、外层 key 重挂载 + 开合 reset 防残留）+ userFormSchema.test.mjs 6 项（校验失败/成功/角色全集/源码级 RHF 在位）；四阶段 check.sh 均 ALL PASS（终态 218/218）
next: 无（BETE-27 范围收尾；后续 T17–T20 页面数据接线另开任务）
```
