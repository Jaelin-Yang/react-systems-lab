# BETE-33-phase6-tests-quality STATUS

```text
state: in_progress — T26、T27 已提交，T28/T29 待做
branch: agent/dev/a18a1e5af2b8（基于 main @ 3a6e7d3）
done: T26 coverage 脚本（c8@^12.0.0）+ 选型判定书面记录（spec.md 裁定 1 区，维持 node:test 不迁移 Vitest）— 提交 9011760；T27 L1 优先 7 项逐文件实核（spec.md 映射表，7/7 已覆盖、0 缺口、0 新增测试，裁定 2a）
next: T28 CDP 关键流程串联 + 失败截图（裁定 3b）→ T29 husky + lint-staged 快检（裁定 4a）
依赖白名单：c8 + husky + lint-staged（3 个 devDependency，不引入 Playwright）
```
