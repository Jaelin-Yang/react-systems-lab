# BETE-34-phase7-ci-deploy-release STATUS

```text
state: in_review — T30–T33 四阶段 + CI 修复 + 验证记录回写完成；PR #27 已合入 main（merge 2eec364，deploy run 50030447046 success），dev 线上三项首验 13/13 + qa 权威复验 7/7 PASS 均已回写（AC-2 闭环），待 tech-lead 合并 PR #28 并最终状态流转
branch: agent/dev/f31b9273f0b3（PR #27，自 main @ 5b5afef；tag v0.4.0 @ b655f76）
done: T30 — `.github/workflows/ci.yml`（pull_request 单 job：npm ci→lint→typecheck→test→build→prettier→!important，QA_CHROME_PATH 指向 runner 预装 Chrome，零 Secrets）；`.nvmrc` + `package.json` engines/packageManager 钉死 node 26.13.1 / npm 12.2.3（三处同源）。
done: T31 — `.github/workflows/deploy.yml`（push main + workflow_dispatch，pages:write/id-token:write，configure-pages→build→upload-pages-artifact(dist)→deploy-pages，注入 VITE_BASE=/react-systems-lab/、VITE_ENABLE_MSW=true、VITE_API_BASE_URL=/react-systems-lab，零 Secrets）；`vite.config.ts` base 由 VITE_BASE 驱动（默认 /）+ spa-404-fallback 构建插件（outDir 经 configResolved 随本次构建解析）；路由 basename 取 BASE_URL；MSW 裁定 3a 早退条件三处同源，worker URL 随 BASE_URL、health 探测随 API 前缀。
done: T32 — README 全项补齐（在线 Demo + 五页截图入库 + 架构概览 + 基线实测 + Mock 口径对齐 3a + 文档链接）；`docs/architecture.md` / `docs/testing.md` / `docs/README.md` 索引；`scripts/capture-screenshots.mjs` 零依赖采集（CDP harness）。
done: T33 — MIT LICENSE（© 2026 Jaelin-Yang）+ README License 段；版本 v0.4.0 同源（package.json/lock、Sidebar/Header、ui-design-spec、wireframes、health mock，v0.0.1 残留 0）；`release-checklist.md` 真实输出（密钥 0 命中、npm audit --omit=dev 0 vulnerabilities、dev 链 4 moderate 不带入）；注解 tag v0.4.0 已推送；AC 白盒 bete34-phase7.test.mjs 14 例。
done: CI 首跑（裁定 1a Chrome headless 实测）— PR #27 check `ci` 绿（run 50010703002 attempt 2，3m8s，289/289；浏览器套件 32.1s）。失败史已修：spa-404-fallback ENOENT（修复 3a1a964 + AC 回归锁）；attempt 1 ui-regression AC-5 偶发 flaky，rerun 后绿（未改 CI 配置）。
done: 子路径本地实测（AC-2，裁定 2a/3a）— VITE_BASE 构建 + vite preview（须同注入 VITE_BASE）+ headless Chrome 9/9：直访/刷新子路由、basename 归位、资源全落子路径、fetch /react-systems-lab/api/health 命中 MSW（{"code":"OK",…,"mock":true}）、Dashboard 无错误态、Sidebar 导航正常。
done: 验证记录回写 — spec.md 裁定节标注终裁 1a–7a 并附「验证记录」（CI 首跑 + 子路径实测）；release-checklist §8 tag / §9 CI/干净 clone 已回写。
done: 合并与首部署 — PR #27 合入 main（merge 2eec364，走 PR）；deploy run 50030447046 success；https://jaelin-yang.github.io/react-systems-lab/ 上线。
done: 线上三项 dev 首验（AC-2）— fetch + headless Chrome 13/13：① 根路径 200、SPA 导航、子路径刷新；② /users 直访 404 + 404.html 壳渲染正常；③ 同源资源 25 个全在子路径、生产 MSW 出数 mock:true/0.4.0、表格 11 行。记录回写 spec 裁定节「验证记录」与 release-checklist §9。
done: qa 权威复验（AC-2 线上三项）— 7/7 PASS（[通过] 评论 01a28398-1a0d-76eb-bf82-3b96dbe66a23，2026-12-17）：刷新/SPA 导航、子路由直访 404+404.html 壳、同源资源 25/25 越界 0 + 生产 MSW 出数 mock:true/0.4.0、表格 11 行；check.sh ALL PASS、289/289；reviewer 同帖抽查一致。已并入 spec 验证记录与 checklist §9。
剩余回写项: 无（qa 7/7 复验结果已并入本记录，见 done 行）——仅剩 tech-lead 合并 PR #28 与最终状态流转。
依赖白名单：零新依赖（裁定 7a，未新增任何依赖）
```
