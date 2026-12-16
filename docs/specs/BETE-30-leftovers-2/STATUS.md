# BETE-30-leftovers-2 STATUS

```text
state: ready
branch: fix/bete-30-leftovers → PR（待开）
done: AC-1..3 全部完成 —— ① DashboardPage 渲染级行为测试（dashboardQueries.test.mjs，
      MSW 500 → role=alert → 点重试双查询 refetch，源码断言保留覆盖 AC-4 静态面）；
      ② 全量预检显式 staleTime=5min（ALL_USERNAMES_STALE_TIME + 口径注释）+ 行为测试
      （二次打开不重拉 / CRUD 失效仍强制重拉）；性能口径已回写 spec「实现口径回写」节。
      check.sh 全绿，测试 248/248（基线 246 + 新增 2），spec AC 勾选。
next: @qa 按 AC-1..3 验收（行为测试名见 spec 实现口径回写节），通过后闭环
```
