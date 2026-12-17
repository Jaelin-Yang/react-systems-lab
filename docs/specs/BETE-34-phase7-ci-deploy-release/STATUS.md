# BETE-34-phase7-ci-deploy-release STATUS

```text
state: in_progress — T30、T31、T32 完成，进行 T33（裁定 1a–7a 已终裁）
branch: agent/dev/f31b9273f0b3（自 main @ 5b5afef）
done: T30 — `.github/workflows/ci.yml`（pull_request 单 job：npm ci→lint→typecheck→test→build→prettier→!important，QA_CHROME_PATH 指向 runner 预装 Chrome，零 Secrets）；`.nvmrc` + `package.json` engines/packageManager 钉死 node 26.13.1 / npm 12.2.3（三处同源）。
done: T31 — `.github/workflows/deploy.yml`（push main + workflow_dispatch，pages:write/id-token:write，configure-pages→build→upload-pages-artifact(dist)→deploy-pages，注入 VITE_BASE=/react-systems-lab/、VITE_ENABLE_MSW=true、VITE_API_BASE_URL=/react-systems-lab，零 Secrets）；`vite.config.ts` base 由 VITE_BASE 驱动（默认 /）+ spa-404-fallback 构建插件（index.html→404.html）；路由 basename 取 BASE_URL 去尾斜杠；MSW 裁定 3a 早退条件三处同源（start.ts/initMsw.ts/mswGate.ts：`!DEV && VITE_ENABLE_MSW !== 'true'`，显式 false 仍一律关闭），worker URL 随 BASE_URL、health 探测随 API 前缀；AC 白盒测试扩至 8 例；check.sh 全绿
done: T32 — README 全项补齐（在线 Demo 链接 + 五页截图表、架构概览、基线改 286、Mock 口径对齐裁定 3a、文档链接）；`docs/architecture.md`（分层/启动/请求链路、状态分工、Mock 边界、路由分包）+ `docs/testing.md`（测试栈/分层/运行/Mock 复用/浏览器套件/提交约定）+ `docs/README.md` 索引更新；`scripts/capture-screenshots.mjs`（零依赖，复用 CDP harness，端口 5290，五页 1440×900 PNG 入库 docs/screenshots/）；AC 白盒测试扩至 11 例；check.sh 全绿
next: T33 — 开源发布检查清单 + LICENSE（MIT，裁定 5a）+ 版本标记 v0.4.0（裁定 6a，package.json + Sidebar/Header 硬编码同步 + 重截截图）+ 发布清单真实输出 + 标签
依赖白名单：零新依赖（裁定 7a，未新增任何依赖）
```
