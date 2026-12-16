# BETE-29-review-leftovers STATUS

```text
state: done
branch: fix/bete-29-leftovers → PR（待开）
done: AC-1..5 全部实施 —— 跨页重名预检（全量用户名 Query + 字段级报错）、Dashboard stats/activities 失败整体 ErrorState+重试、users/products 列表 keepPreviousData 过渡不闪骨架、handleRetryTrend 依赖改稳定 refetch、页头文案去 demo；QA S2 打回已修（products placeholderData 按 pageSize 守卫：模式切换 10↔10_000 回退骨架，翻页/筛选仍顶位），新增 8 测试（246/246），check.sh ALL PASS
next: @qa 复测（S2 回复已发，等重跑原失败测试 + 全量套件）
```
