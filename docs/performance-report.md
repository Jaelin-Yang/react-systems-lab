# 性能报告 — React Systems Lab（BETE-31 Phase 5：T21–T25）

> 口径（AC-5）：每条数据附可复现步骤；单次测量不作普遍结论；开发/生产差异与波动随阶段补录。
> 任务 spec：`docs/specs/BETE-31-performance-phase5/spec.md`。

## 环境

| 项       | 值                                                            |
| -------- | ------------------------------------------------------------- |
| 系统     | macOS 26.7.4（Darwin 25.6.0），x86_64                         |
| Node     | v26.13.1                                                      |
| npm      | 12.2.3                                                        |
| 构建工具 | vite 8.4.2（rolldown 打包器），`npm run build` → `dist/`      |
| 分支     | `feat/perf-phase5`（基线 main @ `a079977`，测试基线 248/248） |
| 数据     | MSW 确定性 Mock（BETE-28，5,000+ 行），无真实网络             |

后续阶段补充：浏览器与设备（T22/T23 手工测量）、`rollup-plugin-visualizer` 输出（T24）。

## T21 — 首屏 chunk 与路由级分包（2026-12-16）

### 复现步骤

```bash
npm run build                    # 产出 dist/
node scripts/chunk-report.mjs    # 零依赖体积表（裁定 2 口径）→ 本节数据
node --experimental-test-module-mocks --import ./tests/helpers/register.mjs \
  --test tests/app/code-splitting.test.mjs   # 分包断言（AC-1 ①②）
```

### 首屏构成（`dist/index.html` 静态引用）

| 资产                                             |           raw |       gzip |
| ------------------------------------------------ | ------------: | ---------: |
| `index-CLGlhX1Q.css`                             |       9.03 kB |    2.44 kB |
| `index-ce5a2HCv.js`（entry：Shell + 共享运行时） |     780.91 kB |  251.70 kB |
| `rolldown-runtime-BLXQ4ufn.js`（modulepreload）  |       0.76 kB |    0.44 kB |
| **首屏合计**                                     | **790.70 kB** | ≈ 254.6 kB |

- 单位注：本表 kB = 1024 字节（`chunk-report.mjs` 磁盘字节数换算）；vite reporter 按 1000 进制报数，同一 entry 它显示 799.65 kB（= 780.91 kB本表口径）。
- 首屏**不含**任何页面代码：`DashboardPage / UsersPage / ProductsPage / PlaygroundPage / SettingsPage / NotFoundPage / App(/tokens)` 全部为独立 chunk，按路由动态加载。
- 首屏**不含 echarts**：`charts / components / parseGeoJson / graphic / customGraphicKeyframeAnimation / core / renderers` 等图表 chunk 经 `TrendChart` → `DashboardPage` 懒加载链路按需拉取（BETE-28 拆分，本批确认未回退）。
- entry 内的 antd/react 等共享运行时为 Shell（Sidebar/Header/ConfigProvider）所必需，属预期首屏内容。

### 路由级分包（7 个页面 chunk）

| 页面 chunk                   |      raw |     gzip |
| ---------------------------- | -------: | -------: |
| `PlaygroundPage-BOnqC2fe.js` | 65.65 kB | 23.02 kB |
| `ProductsPage-CR6jTlSk.js`   | 52.33 kB | 16.57 kB |
| `UsersPage-Cflq-h5Y.js`      | 38.83 kB | 14.67 kB |
| `App-CHbnS04B.js`（/tokens） | 32.42 kB | 12.18 kB |
| `DashboardPage-Bef4NNh7.js`  | 12.59 kB |  4.84 kB |
| `SettingsPage-CRlX--hR.js`   |  7.05 kB |  2.38 kB |
| `NotFoundPage-PeyMUoJM.js`   |  0.45 kB |  0.34 kB |

加载状态：7 条路由全部经 `lazyPage`（`React.lazy` + `<Suspense fallback={<RouteFallback />}>`），`RouteFallback` 渲染带 `role="status"` / `aria-label` 的局部 Spin（非整页遮罩）——静态断言见 `tests/app/code-splitting.test.mjs`「T21 AC-1①」；五页真实打开行为由 `tests/shell-acceptance.test.mjs` 浏览器组兜底。

### 前后对比（裁定 1：仅记录现状，只对确有收益者动手）

- **本阶段构建配置零改动**：`git diff a079977 -- vite.config.ts src/ index.html package.json package-lock.json` 为空（仅新增测试与脚本，不参与构建产物），故 **before（main @ `a079977`）= after（本分支）**，chunk 哈希与体积一致。
- 结论：路由级分包与 echarts 独立 chunk 均已在位且被断言固化；首屏唯一显著项是 entry（780.91 kB raw / 251.70 kB gzip），其构成（antd/react/zod 等共享依赖占比）**待 T24 `rollup-plugin-visualizer` 出工具输出后复核**，届时再判断是否值得 `manualChunks`——按裁定 1，无数据支撑前不主动拆。
- 全量 assets 表（44 个文件，合计 2,647.58 kB raw）以 `node scripts/chunk-report.mjs` 实时产出为准；T24 将附 visualizer 输出与逐项收益/代价分析，T25 汇总最终 after 对照。

### 波动与限制

- 体积为磁盘文件大小（gzip level 9 本地计算），非网络传输测量；无线上环境，不声称线上收益（L1）。
- 构建体积在同输入下确定性可复现；本节无耗时类数据。

## 待续

- **T22**：Profiler 测量驱动的渲染优化（断言只计 render/commit 次数；耗时数据走手工测量 + Playground 演示）。
- **T23**：筛选链路 deferred 优化（或「已测无收益」）+ 滚动/筛选/空态三态核验。
- **T24**：`rollup-plugin-visualizer` 输出 + chunk 审查 + 重复依赖/polyfill 结论。
- **T25**：补齐环境（浏览器/设备）、测量步骤、波动与限制、未解决问题，形成终版对照。
