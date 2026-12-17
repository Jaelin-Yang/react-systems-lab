# BETE-33-phase6-tests-quality STATUS

```text
state: in_progress — T26 已提交，T27/T28/T29 待做
branch: agent/dev/a18a1e5af2b8（基于 main @ 3a6e7d3）
done: T26 coverage 脚本（c8@^12.0.0，"coverage": "c8 --reporter=text --reporter=lcov npm test"）+ 选型判定书面记录（spec.md「裁定 1 书面记录」，裁定 1a 不迁移 Vitest）
next: T27 L1 优先 7 项映射逐条核验（缺则补）→ T28 CDP 关键流程串联 + 失败截图 → T29 husky + lint-staged 快检
依赖白名单：c8 + husky + lint-staged（3 个 devDependency，不引入 Playwright）
```
