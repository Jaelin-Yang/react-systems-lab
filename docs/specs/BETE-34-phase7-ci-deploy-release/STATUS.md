# BETE-34-phase7-ci-deploy-release STATUS

```text
state: in_progress — T30 完成，进行 T31→T32→T33（裁定 1a–7a 已终裁）
branch: agent/dev/f31b9273f0b3（自 main @ 5b5afef）
done: T30 — `.github/workflows/ci.yml`（pull_request 单 job：npm ci→lint→typecheck→test→build→prettier→!important，QA_CHROME_PATH 指向 runner 预装 Chrome，零 Secrets）；`.nvmrc` + `package.json` engines/packageManager 钉死 node 26.13.1 / npm 12.2.3（三处同源）；AC 白盒测试 tests/integration/bete34-phase7.test.mjs（3 例）；check.sh 全绿
next: T31 — GitHub Pages 部署（vite base 子路径 /react-systems-lab/、404.html SPA fallback、VITE_ENABLE_MSW 演示口径 3a、deploy.yml）
依赖白名单：零新依赖（裁定 7a，未新增任何依赖）
```
