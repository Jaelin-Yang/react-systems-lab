# BETE-27-app-foundation STATUS

```text
state: ready（T12 完成）
branch: feat/app-foundation
done: T12 Providers 组合 — AppProviders（ConfigProvider → QueryClientProvider → StartupErrorBoundary → RouterProvider 顺序与职责注释同文件）+ main.tsx 仅组合 + dev MSW 懒加载迁入 providers/initMsw（DEV 判断与 VITE_ENABLE_MSW=false 分支不变）+ 启动失败兜底页；check.sh 全绿（tests/app/providers.test.mjs 5/5；mock 隔离测试的 MSW 启动点 allowlist 随迁至 initMsw.ts，main.tsx 现同受检）
next: T13 feature 模块组织 — 渐进式 git mv + docs/feature-boundaries.md 依赖方向约定 + 环/方向检测测试
```
