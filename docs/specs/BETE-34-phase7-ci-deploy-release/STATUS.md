# BETE-34-phase7-ci-deploy-release STATUS

```text
state: in_review — T30–T33 四阶段全部完成（裁定 1a–7a 已终裁），待 PR/CI/tag 回写后交 qa
branch: agent/dev/f31b9273f0b3（自 main @ 5b5afef）
done: T30 — `.github/workflows/ci.yml`（pull_request 单 job：npm ci→lint→typecheck→test→build→prettier→!important，QA_CHROME_PATH 指向 runner 预装 Chrome，零 Secrets）；`.nvmrc` + `package.json` engines/packageManager 钉死 node 26.13.1 / npm 12.2.3（三处同源）。
done: T31 — `.github/workflows/deploy.yml`（push main + workflow_dispatch，pages:write/id-token:write，configure-pages→build→upload-pages-artifact(dist)→deploy-pages，注入 VITE_BASE=/react-systems-lab/、VITE_ENABLE_MSW=true、VITE_API_BASE_URL=/react-systems-lab，零 Secrets）；`vite.config.ts` base 由 VITE_BASE 驱动（默认 /）+ spa-404-fallback 构建插件；路由 basename 取 BASE_URL；MSW 裁定 3a 早退条件三处同源，worker URL 随 BASE_URL、health 探测随 API 前缀；AC 白盒测试扩至 8 例。
done: T32 — README 全项补齐（在线 Demo + 五页截图入库 + 架构概览 + 基线 286 + Mock 口径对齐 3a + 文档链接）；`docs/architecture.md` / `docs/testing.md` / `docs/README.md` 索引；`scripts/capture-screenshots.mjs` 零依赖采集（CDP harness，端口 5290）；AC 白盒测试扩至 11 例。
done: T33 — MIT LICENSE（© 2026 Jaelin-Yang）+ README License 段；版本 v0.4.0 同源（package.json/lock、Sidebar/Header、ui-design-spec、wireframes、health mock，v0.0.1 残留 0）；发布检查清单 `release-checklist.md`（密钥 0 命中、个人信息无真实值、仅 .env.example 跟踪、npm audit --omit=dev 0 vulnerabilities、npm outdated 记录、dev 链 4 moderate 不带入）；五页截图按 v0.4.0 重截；AC 白盒测试扩至 14 例；基线 289 项；check.sh 全绿。
回写项: 注解 tag v0.4.0 推送；PR 首跑 CI 全绿 + Chrome headless 记录（回写 spec 裁定节 + checklist）；Pages 首部署后 AC-2 公开 URL 验证（刷新/子路由/资源路径）。
依赖白名单：零新依赖（裁定 7a，未新增任何依赖）
```
