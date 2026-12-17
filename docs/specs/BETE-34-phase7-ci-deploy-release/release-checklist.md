# T33 开源发布检查清单（BETE-34 AC-4 附记录）

> 逐项真实命令输出（2026-12-17，分支 `agent/dev/f31b9273f0b3`）。
> 「回写项」在 PR / tag 落地后补记录（同 spec 裁定回写约定）。

## 1. 密钥扫描（tracked 文件）

```bash
git ls-files -z | xargs -0 grep -nEI \
  '-----BEGIN [A-Z ]*PRIVATE KEY|AKIA[0-9A-Z]{16}|(ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{36}|github_pat_[A-Za-z0-9_]{22}|xox[baprs]-[A-Za-z0-9-]{10,}|sk-[A-Za-z0-9]{20,}|AIza[0-9A-Za-z_-]{35}|eyJ...jwt...'
```

- 结果：**0 命中**（排除 `package-lock.json` 后无输出）。
- 赋值型敏感词（`api_key/secret/access_token/password = "…"`）扫描：**0 命中**
  （排除锁文件、`*.test.mjs`、`src/mocks/` 测试夹具后无输出）。

## 2. 个人信息扫描

- 邮箱：全量命中仅两类——测试夹具 `*.example.com`（`zhangsan@example.com` 等）
  与 `package-lock.json` 内上游 deprecation 文案（`i@izs.me`），**无真实个人邮箱**。
- 本机绝对路径（`/Users/…`、`C:\Users`）：**0 命中**。

## 3. 本地文件 / 敏感文件跟踪检查

```bash
git ls-files | grep -EI '(^|/)\.env($|\.)|\.pem$|\.key$|id_rsa|credentials|secret|test-results/'
# → 仅 .env.example（模板，占位值）
grep -n '^\.env' .gitignore
# → 12:.env / 13:.env.* （真实 .env 已忽略，未跟踪）
```

- `git status` 中无 `.env` / 密钥类未跟踪文件；`test-results/` 已在 `.gitignore`。
- `.env.example` 内容核验：仅 `VITE_ENABLE_MSW` / `VITE_API_BASE_URL` / `VITE_BASE` 占位与注释，**无真实值**。

## 4. LICENSE（裁定 5a）

- 根目录 `LICENSE` = **MIT**，`Copyright (c) 2026 Jaelin-Yang`。
- README「License」段：`[MIT](./LICENSE) © 2026 Jaelin-Yang` —— 与 LICENSE 一致。

## 5. 依赖漏洞（真实输出）

```bash
npm audit --omit=dev
# → found 0 vulnerabilities        ← 生产依赖 0 漏洞
npm audit
# → 4 moderate（minimatch via c8 → glob，仅 dev 链）
#   修复需 npm audit fix --force → c8@9.1.0 破坏性变更
```

- 处置：生产依赖 **0 漏洞**；dev 链 4 个 moderate 修复需破坏性升级 c8——
  依赖变更不在本批范围（裁定 7a 零新依赖 / 范围纪律），**不带入本提交**，如需升级另开 issue。

## 6. 过期依赖（`npm outdated`）

- 结果：antd / eslint / prettier / vite / react-router 等有 patch/minor 落后
  （semver 范围内，`npm ci` 按 lockfile 可复现）；`typescript` 6.0.3 → latest 7.0.2 为
  **major**，不属本批。
- 处置：本批不升任何依赖（零依赖裁定 7a），记录现状即可。

## 7. README / 截图 / Demo（T32 已覆盖）

- README 全项与截图存在性由 `bete34-phase7.test.mjs` AC-3 三例断言。
- 版本升 `v0.4.0` 后已用 `node scripts/capture-screenshots.mjs` **重截五页截图**
  （侧栏版本号显示 v0.4.0，dashboard.png 目检核验）。

## 8. 版本标记（裁定 6a）

- `package.json` / `package-lock.json` version：`0.4.0`（lock 经 `npm install --package-lock-only` 同步，无依赖变更）。
- UI 同步：`Sidebar.tsx` / `Header.tsx` / `docs/ui-design-spec.md` / `docs/ui-page-wireframes.md`
  版本号 `v0.4.0`；`src/mocks/data/health.ts` mock version `0.4.0`。
- 全仓 `v0.0.1` 残留：**0**。
- 注解 tag `v0.4.0`：随 T33 提交（`b655f76`）创建并已推送（指向 T33 提交）。

## 9. CI 状态 / 干净环境

- CI 首跑（PR #27 → main）：`npm ci → lint → typecheck → test → build → prettier → !important`
  **全绿**（run `50010703002` attempt 2，3m8s，289/289）+ Chrome headless 实测记录
  （浏览器套件 32.1s，`QA_CHROME_PATH=/usr/bin/google-chrome`）→ 已回写本文件与
  spec 裁定节「验证记录」。失败史：首跑 ENOENT（`spa-404-fallback` 写死 dist，
  修复 `3a1a964`）；attempt 1 键盘焦点用例偶发 flaky，rerun 后绿（未改 CI 配置）。
- 干净 clone 启动：由 CI 的 `npm ci`（runner 全新环境 lockfile 安装）+ 全量
  `npm test` 289/289 覆盖 —— **已验证**（即上述 CI 首跑）。
- 线上 Demo（AC-2 公开 URL 刷新/子路由/资源路径）：dev 首验已回写 —— PR #27 合并
  （merge `2eec364`）后 deploy run `50030447046` success，首部署完成；dev 实测 **13/13**
  （根路径 200 + SPA 导航/子路径刷新、子路由直访 404 + 404.html 壳、子路径资源 25 个
  全在位、生产 MSW 出数 `mock:true`/`version 0.4.0`、/users 表格 11 行），记录见
  spec 裁定节「验证记录」；合并前本地子路径实测 9/9 亦记录于同节。
- 线上 Demo **qa 复验（AC-2 权威补验）：7/7 PASS**（[通过] 评论
  `01a28398-1a0d-76eb-bf82-3b96dbe66a23`，2026-12-17）——① 刷新/SPA 导航 h1 切换正常；
  ② 子路由直访 404 + 404.html 壳渲染「用户管理」；③ 同源资源 25/25 越界 0、生产 MSW
  出数 `mock:true`/`version 0.4.0`、表格 11 行；同轮 `check.sh` ALL PASS、289/289。
  **回写项已闭环**，AC-2 线上三项全部通过（qa 结论见 issue 线程，reviewer 同帖抽查一致）。
