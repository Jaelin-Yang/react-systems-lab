# BETE-34-phase7-ci-deploy-release STATUS

```text
state: in_progress — T30、T31 完成，进行 T32→T33（裁定 1a–7a 已终裁）
branch: agent/dev/f31b9273f0b3（自 main @ 5b5afef）
done: T30 — `.github/workflows/ci.yml`（pull_request 单 job：npm ci→lint→typecheck→test→build→prettier→!important，QA_CHROME_PATH 指向 runner 预装 Chrome，零 Secrets）；`.nvmrc` + `package.json` engines/packageManager 钉死 node 26.13.1 / npm 12.2.3（三处同源）。
done: T31 — `.github/workflows/deploy.yml`（push main + workflow_dispatch，pages:write/id-token:write，configure-pages→build→upload-pages-artifact(dist)→deploy-pages，注入 VITE_BASE=/react-systems-lab/、VITE_ENABLE_MSW=true、VITE_API_BASE_URL=/react-systems-lab，零 Secrets）；`vite.config.ts` base 由 VITE_BASE 驱动（默认 /）+ spa-404-fallback 构建插件（index.html→404.html）；路由 basename 取 BASE_URL 去尾斜杠；MSW 裁定 3a 早退条件三处同源（start.ts/initMsw.ts/mswGate.ts：`!DEV && VITE_ENABLE_MSW !== 'true'`，显式 false 仍一律关闭），worker URL 随 BASE_URL、health 探测随 API 前缀；AC 白盒测试扩至 8 例；check.sh 全绿
next: T32 — README 全项补齐（Demo 链接/截图/架构概览/测试计数）+ docs/architecture.md + docs/testing.md
依赖白名单：零新依赖（裁定 7a，未新增任何依赖）
```
