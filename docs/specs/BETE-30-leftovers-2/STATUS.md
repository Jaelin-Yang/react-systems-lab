# BETE-30-leftovers-2 STATUS

```text
state: done
branch: fix/bete-30-leftovers → PR #23 合入 main
done: AC-1..3 全部完成并经 tech-lead 终验 —— ① DashboardPage 渲染级行为测试
      （dashboardQueries.test.mjs，MSW 500 → role=alert → 点重试双查询 refetch，
      源码断言保留覆盖 AC-4 静态面）；② 全量预检显式 staleTime=5min
      （ALL_USERNAMES_STALE_TIME + 口径注释）+ 行为测试（二次打开不重拉 /
      CRUD 失效仍强制重拉）；性能口径已回写 spec「实现口径回写」节。
      终验复跑 check.sh ALL PASS，npm test 248/248（基线 246 + 新增 2），
      spec AC 勾选；qa 通过、reviewer APPROVED（遗留 3 nit 已裁定：
      本文件状态过时项随终验闭环，另 2 条测试健壮性 nit 不跟进）。
next: 无（已合入 main，本单闭环）
```
