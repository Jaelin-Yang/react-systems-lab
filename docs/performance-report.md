# 性能报告 — React Systems Lab（BETE-31 Phase 5：T21–T25）

> 口径（AC-5）：每条数据附可复现步骤；单次测量不作普遍结论；开发/生产差异与波动随阶段补录。
> 任务 spec：`docs/specs/BETE-31-performance-phase5/spec.md`。

## 环境

| 项       | 值                                                                                 |
| -------- | ---------------------------------------------------------------------------------- |
| 系统     | macOS 26.7.4（Darwin 25.6.0），x86_64                                              |
| Node     | v26.13.1                                                                           |
| npm      | 12.2.3                                                                             |
| 构建工具 | vite 8.4.2（rolldown 打包器），`npm run build` → `dist/`                           |
| 浏览器   | Google Chrome 159.0.8154.107（headless + CDP，`QA_CHROME_PATH` 可覆盖；行为锚用）  |
| 分支     | `feat/perf-phase5`（基线 main @ `a079977`，测试基线 248/248；本批终态 258/258）    |
| 数据     | MSW 确定性 Mock（BETE-28，5,000+ 行；虚拟列表测量用同源种子 5,284 行），无真实网络 |

T24 工具输出已提交 `docs/performance/rollup-visualizer.html`。T22/T23 渲染测量均为 node:test 无浏览器环境（dev 构建采样，dev/prod 差异见 T22 节），三态行为锚由 headless Chrome 浏览器组覆盖。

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

## T22 — Profiler 测量驱动的渲染优化（2026-12-16）

> 裁定 4：测试只断言 render/commit 次数，**不**断言耗时；本节耗时数据为 dev 模式诊断采样（不作普遍结论），可复现入口见下。

### 复现步骤

```bash
npm test          # 全量 255/255（含 tests/integration/renderOptimization.test.mjs，5 个 T22 用例）
# 单独跑 T22：
node --experimental-test-module-mocks --import ./tests/helpers/register.mjs \
  --test tests/integration/renderOptimization.test.mjs
```

### 测量方法（计数口径）

- **计数代理**：`mock.module` 把被测组件的子组件换成计数代理（`TrendBadge`→StatCard、`EmptyState`→RecentActivityCard、`PageHeader`→DashboardView）。父级每次重渲染都创建新的子元素 → 代理函数执行 +1；memo bailout 时子元素引用不变、React 跳过 → 代理不执行。**代理计数 == 被测组件 render 次数**。
- **Profiler 只做两件事**：commit 同步（驱动器等 `onRender` 落账再断言）+ 耗时诊断输出。实证：`onRender` 在被包裹子树的**任意** commit 都触发（含子组件内部 state 提交，如 antd Wave），不能用来隔离 memo bailout——所以断言一律走代理，不走 Profiler。
- 驱动器：函数组件 `useState` force（`setTick(i)` 用互异值，避免 React bailout），每场景挂载 + 5 次父级更新。
- `TrendChartCard` 整块 stub：真实 `ChartSlot` 挂载会动态 import echarts（node 下无 canvas），且图表不在本文件计数口径内。

### 成对数据（问题场景 → Profiler 测量 → 优化 → 复测）

**① memo(StatCard)**（4 卡 × 挂载 + 5 次父更新，期望 24 → 4）

| 场景（同输入、同驱动）   | render 次数（before） | render 次数（after） |
| ------------------------ | --------------------: | -------------------: |
| 无 memo 边界（命名导出） |                  24 ✗ |              **4** ✓ |
| memo 默认导出（优化后）  |                  24 ✗ |              **4** ✓ |

- before 实测（改动前源码，`default` 尚未 memo 化，故「memo」场景也是 24）：`render=24（挂载 4 + 5 次更新）`。
- after 实测：无 memo 边界 `render=24`；memo 后 `render=4`（仅挂载）。
- Profiler actualDuration 采样（dev，ms）：无 memo `[6.786, 1.340, 0.595, 0.498, 0.717, 0.556]` vs memo `[1.136, 0.058, 0.044, 0.041, 0.045, 0.041]`——更新期 4 卡合计从 ~0.5–1.3ms 降到 ~0.04ms 量级（dev 采样，仅作方向性参考）。

**② memo(RecentActivityCard) + onToggle 稳定引用**（items 空 → EmptyState 代理计数，挂载 + 5 次更新）

| 场景                                  | render（before） | render（after） |
| ------------------------------------- | ---------------: | --------------: |
| 无 memo 边界（优化前组件）            |              6 ✗ |             6 ✗ |
| memo + 内联箭头 `onToggle={() => {}}` |              6 ✗ |     6 ✗（击穿） |
| memo + useCallback 稳定引用           |              6 ✗ |         **1** ✓ |

- before（无 memo）：inline 与 stable 均 `render=6（挂载 1 + 5 次更新）`——当时组件未 memo，回调稳不稳定无关。
- after：memo 已在位，内联箭头仍 `render=6`（**问题场景**：每次父渲染新函数击穿 memo）；DashboardPage 改 `handleToggleActivity = useCallback(...)` 后 `render=1`（仅挂载）。
- Profiler 采样（dev，ms）：内联 `[0.239, 0.166, 0.186, 0.172, 0.173, 0.191]` vs 稳定 `[0.340, 0.011, 0.010, 0.030, 0.010, 0.010]`。
- 源码接线断言：`renderOptimization.test.mjs`「DashboardPage 源码 —— onToggleActivity 走 useCallback」锁定 `useCallback` 写法且禁止内联回潮。

**③ DashboardView 整页**（真实 READY props，PageHeader 代理计数本体，TrendBadge 代理计数统计卡）

| 指标                          | before | after |
| ----------------------------- | -----: | ----: |
| DashboardView 本体（未 memo） |      6 |     6 |
| 4 张统计卡 render             |     24 | **4** |

- after：视图本体每次父更新仍渲染（见「已测不做」①），但统计卡已被 memo 保护保持 4 次。
- Profiler 采样（dev，ms，after）：`[50.074, 0.603, 0.595, 0.361, 0.365, 0.491, 0.944]`——首项为挂载（含 antd 首渲染），更新期稳定在 ~0.4–0.9ms。

### 已测不做记录（裁定 1/4）

| 候选优化              | 实测（真实状态迁移序列）                     | 实测（稳定 props 对照）      | 结论     |
| --------------------- | -------------------------------------------- | ---------------------------- | -------- |
| `memo(DashboardView)` | 6 次渲染 = **0 次 bailout**（每次都改 prop） | 1 次（机制成立，可 bailout） | **不做** |

- **不做理由**：真实页面每次用户操作（刷新 / 展开 / 切 7·30 天 / 播报）至少改变一个 prop，memo 比较全失败 → 0 收益；稳定 props 场景仅对应父级纯噪声重渲染，而 DashboardView 本体更新渲染 ~0.4–0.9ms（dev），且子组件已各自 memo 保护——按裁定 1「无测量收益的 memo 化一律不做」。
- `STAT_ICONS` / `STAT_TONES` 已是模块级常量（非每渲染新建）；活动列表 `slice(0, 3)` 为 O(3)，`useMemo` 包裹无收益 → 不做。

### Context 扩散识别（AC-2）

- 全仓 `src/` **零** `createContext`（自定义 Context 不存在）。
- 库 Context 使用面两处：`ConfigProvider theme={antdTheme}`（`src/theme/antdTheme.ts` 模块级常量）、`QueryClientProvider client={appQueryClient}`（`src/api/queryClient.ts` 模块级单例）。均为**恒定引用**，Provider value 无每次渲染新建对象 → **无扩散，无需处置**（记录即结）。

### 开发 / 生产模式测量差异

- render 次数：**确定性，dev/prod 一致**（本节数字即断言口径，任何模式复现相同）。
- 耗时数据：本节 `actualDuration` 为 **React dev 构建**（未压缩 + 额外校验）采样，绝对值偏大且机器相关，只作方向性参考；**生产口径测量路径** = `npm run build && vite preview` + React DevTools Profiler 录制，或 Playground「重复渲染」实验（`performance.now()` 计时，纯函数 render 计数与耗时对照）。
- 波动与限制：单机单次采样不作普遍结论（口径见报告头）；Profiler 含子组件内部 commit（antd Wave 等），duration 序列长度可 ≥ render 数——断言不依赖它。

## T23 — 筛选/输入链路：先测后改 + 三态核验（2026-12-16）

### 复现步骤

```bash
npm test          # 全量 258/258（含 tests/integration/filterOptimization.test.mjs，3 个 T23 用例）
# 单独跑 T23：
node --experimental-test-module-mocks --import ./tests/helpers/register.mjs \
  --test tests/integration/filterOptimization.test.mjs
```

### 三态核验（AC-3：滚动 / 筛选 / 空数据）

本阶段对列表链路的唯一代码改动是给 `VirtualProductList` 默认导出加 memo 边界（见下），三态行为零改动；全部沿用 BETE-28 已验收锚点回归，check.sh 全绿：

| 状态   | 锚点测试                                                                                                                                                                                                                                                                                                                                                 |
| ------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 滚动   | `products.test.mjs`「虚拟列表 — 窗口化渲染 + 滚动高度占位（防塌陷）」「虚拟列表网格同源（渲染级）+ 行高常量」；`products-browser.test.mjs`「虚拟列表对比区 768 断点 — 高度不塌陷/表头不错位/窗口化」「视口 1440→390 切换 — …虚拟列表降 4 列 + min-height 兜底」                                                                                          |
| 筛选   | `products-browser.test.mjs`「模式切换保留筛选条件与结果（行为实测，1440）」「搜索无匹配 → 空态 → 清除筛选恢复（异常路径，1440）」；`users-browser.test.mjs`「防抖搜索 — 输入即回显、300ms 内计数不变、防抖后过滤（行为实测，1440）」「角色筛选后自动回第 1 页（行为实测，1440）」；防抖 effect 等值守卫（`users.test.mjs` / `products.test.mjs` 源码级） |
| 空数据 | `products.test.mjs`「空态与错误态」（filtered/blank/virtual/error 四路径）；`users.test.mjs`「筛选无结果 → 表格内『无匹配用户』+ 清除筛选」「无数据且无筛选 →『暂无用户』+ 新建用户」                                                                                                                                                                    |

浏览器组锚点为 headless Chrome（CDP，1440/768/390 视口）真实行为实测；node:test 组锚点为 SSR/源码级断言。两组均在 `bash scripts/check.sh` 内执行，无并发。

### 筛选链路架构事实（useDeferredValue 判定依据）

- **筛选/排序在服务端**：`keywordInput`（每次键击）→ 300ms 防抖 → `keyword` → Query Key（`q`/`category`/`status`/`page`…）→ MSW HTTP 过滤排序。客户端**零 O(n) 过滤/排序计算**，不存在可延迟的昂贵派生值。
- `keywordInput` 只喂受控 Input 的 `value`（`onKeywordChange={setKeywordInput}`）；列表消费的是 Query 数据，键击期间 `products` 引用不变。
- 结论：**`useDeferredValue` 已测不适用**（无目标值）——源码级断言固化在 `filterOptimization.test.mjs` 第 3 例（listParams useMemo、`q: keyword.trim()`、防抖 300ms、四个筛选相关文件零 `useDeferredValue`）。

### 成对测量（问题场景 → Profiler 测量 → 优化 → 复测）

测量对象：键击 → 父级重渲染 → 虚拟列表以相同 props 重建元素，重建量以 `renderNameCell` 计数代理计量（每次渲染一行调用一次，同 T22 口径）。数据量 5,284 行（`createProductSeed()` 确定性种子，与 MSW 同源）。

| 场景（同输入、同驱动）       | 键击窗口行重建 | 键击期 Profiler actualDuration（dev，ms） |
| ---------------------------- | -------------: | ----------------------------------------- |
| 优化前（命名导出，每次键击） |   **11 行/键** | ~0.2–9.6（5 键合计 55 行）                |
| 优化后（`memo` 默认导出）    |     **0 行** ✓ | ~0.006–0.007（bailout）                   |

- 挂载分解（优化前）：`[17, 28, 28]`——首帧按 `initialRect`（640px）算 17 行窗口，virtualizer 测量收敛为 11 行；键击期窗口稳定 11 行/键（5 键逐键等量，断言「每键全量重建」）。
- Profiler 采样（优化前，含挂载）：`[85.858, 15.146, 1.008, 9.296, 0.200, 7.773, 9.024, 9.566, 7.629]`；优化后：`[31.196, 11.657, 0.343, 0.007, 0.007, 0.006, 0.006, 0.006]`。
- **优化**：`VirtualProductList.tsx` 默认导出改 `export default memo(VirtualProductList)`（命名导出保留未 memo 实现作测试对照，同 T22 模式）。真实页面键击期间三个 props 引用均稳定：`products`（Query 数据，防抖后才变）、`isMobile`（state）、`onDetail={setDrawerProduct}`（setState 函数）→ memo 可 bailout。
- 对比记录条件：数据量 5,284 行；设备 macOS 26.7.4 x86_64 / Node v26.13.1；浏览器——本节数字为 node:test（无浏览器，domShim 模拟视口）dev 构建采样，三态行为由上述 headless Chrome 锚点覆盖；单机单次采样不作普遍结论。

### 已测不做记录（裁定 1/4）

| 候选优化                         | 实测                               | 结论                         |
| -------------------------------- | ---------------------------------- | ---------------------------- |
| `useDeferredValue(keywordInput)` | 架构上无目标值（服务端过滤，见上） | **不适用（已测无收益前提）** |

## T24 — 构建分析接入与 chunk 审查（2026-12-17）

### 复现步骤

```bash
ANALYZE=1 npm run build      # 产出 docs/performance/rollup-visualizer.html（工具输出，已提交）
npm run build                # 默认构建：分析插件不激活，产物与接入前一致
node scripts/chunk-report.mjs  # 零依赖 chunk 体积表（裁定 2 口径）→ 下表
bash scripts/check.sh        # lint/typecheck/test/build/prettier/!important 全绿
```

### 工具接入（裁定 2 白名单）

- `rollup-plugin-visualizer@7.3.0`：白名单唯一允许新增的工具依赖（devDependency，按需安装）。
- `vite.config.ts` 以 `ANALYZE=1` 门控注册插件——默认 `npm run build` / `check.sh` 零副作用；输出 treemap + gzip 的自包含 HTML（1.6 MB）到 `docs/performance/rollup-visualizer.html`，已提交；`.prettierignore` 排除该生成物。未引入 sourcemap 解析等其他工具。
- 体积表由零依赖 `scripts/chunk-report.mjs` 产出（`dist/assets` 磁盘字节），与工具输出同时提交，缺一不可（AC-4）。

### chunk 体积表（2026-12-17 构建，T23 后产物）

首屏（`dist/index.html` 静态引用）：

| 资产                                             |           raw |       gzip |
| ------------------------------------------------ | ------------: | ---------: |
| `index-4xny3QSO.js`（entry：Shell + 共享运行时） |     780.91 kB |  251.71 kB |
| `index-CLGlhX1Q.css`                             |       9.03 kB |    2.44 kB |
| `rolldown-runtime-BLXQ4ufn.js`（modulepreload）  |       0.76 kB |    0.44 kB |
| **首屏合计**                                     | **790.70 kB** | ≈ 254.6 kB |

全量 assets（44 个，按 raw 降序；✅ = 首屏引用）：

| 文件                                         |       raw |      gzip | 首屏 |
| -------------------------------------------- | --------: | --------: | :--: |
| `index-4xny3QSO.js`                          | 780.91 kB | 251.71 kB |  ✅  |
| `components-vsOLxzei.js`                     | 253.09 kB |  80.15 kB |      |
| `charts-DP30YoKT.js`                         | 252.93 kB |  81.77 kB |      |
| `parseGeoJson-YRUvuDxf.js`                   | 239.06 kB |  81.74 kB |      |
| `table-BXslY_eO.js`                          | 201.59 kB |  62.66 kB |      |
| `graphic-CvA89Evh.js`                        | 145.82 kB |  48.40 kB |      |
| `customGraphicKeyframeAnimation-Br6L4Bfy.js` | 140.98 kB |  47.88 kB |      |
| `schemas-B5tIdGmY.js`                        | 128.84 kB |  39.10 kB |      |
| `card-E2llTWa_.js`                           |  98.31 kB |  32.55 kB |      |
| `PlaygroundPage-W6B6O8oJ.js`                 |  65.65 kB |  23.02 kB |      |
| `ProductsPage-Cs1YT69c.js`                   |  52.34 kB |  16.58 kB |      |
| `tag-C1ZsbUp-.js`                            |  43.42 kB |  13.54 kB |      |
| `UsersPage-BrLAmvpY.js`                      |  38.83 kB |  14.67 kB |      |
| `renderers-C8RoBbVE.js`                      |  32.89 kB |  12.64 kB |      |
| `App-CHbEDOAv.js`                            |  32.42 kB |  12.18 kB |      |
| `message-DMCdHBh8.js`                        |  25.35 kB |   9.13 kB |      |
| `style-DAzWmGkM.js`                          |  15.46 kB |   3.65 kB |      |
| `DashboardPage-BuxN_TF0.js`                  |  12.65 kB |   4.87 kB |      |
| `EmptyState-BHELkuIh.js`                     |  11.77 kB |   4.56 kB |      |
| `segmented-DuZ42H-O.js`                      |   9.37 kB |   3.58 kB |      |
| `index-CLGlhX1Q.css`                         |   9.03 kB |   2.44 kB |  ✅  |
| `FilterToolbar-Htl1H_zc.js`                  |   8.86 kB |   3.23 kB |      |
| `SettingsPage-DSRsRoER.js`                   |   7.05 kB |   2.38 kB |      |
| `PlaygroundPage-BKqMRuV-.css`                |   6.79 kB |   1.63 kB |      |
| `DashboardPage-xMnw3WF3.css`                 |   5.32 kB |   1.17 kB |      |
| `core-CKSSC_YH.js`                           |   4.68 kB |   2.17 kB |      |
| `App-DfYYWtAX.css`                           |   4.42 kB |   1.11 kB |      |
| `SettingsPage-CQbUC6Io.css`                  |   3.60 kB |   1.00 kB |      |
| `ProductsPage-BAB-aG5A.css`                  |   3.31 kB |   0.96 kB |      |
| `createSeriesData-BlbOXqeT.js`               |   3.13 kB |   1.26 kB |      |
| `TrendChart-DjYASsOG.js`                     |   2.74 kB |   1.44 kB |      |
| `UsersPage-CvjsYDLI.css`                     |   1.64 kB |   0.59 kB |      |
| `rolldown-runtime-BLXQ4ufn.js`               |   0.76 kB |   0.44 kB |  ✅  |
| `PageHeader-5N5jX5Kx.css`                    |   0.73 kB |   0.36 kB |      |
| `FilterToolbar-CbKgFSX1.css`                 |   0.72 kB |   0.31 kB |      |
| `PageHeader-Bba_zufq.js`                     |   0.61 kB |   0.29 kB |      |
| `statusTone-4zw8uyqC.js`                     |   0.54 kB |   0.16 kB |      |
| `EmptyState-CwmYIZto.css`                    |   0.47 kB |   0.26 kB |      |
| `NotFoundPage-CHuZYI6u.js`                   |   0.45 kB |   0.34 kB |      |
| `StatusTag-BzqWzOgI.js`                      |   0.35 kB |   0.25 kB |      |
| `NotFoundPage-CL_YipBW.css`                  |   0.33 kB |   0.21 kB |      |
| `schemas-paLp1dwU.css`                       |   0.21 kB |   0.15 kB |      |
| `StatusTag-ClyHkdUQ.css`                     |   0.18 kB |   0.16 kB |      |
| `TrendChart-DSgoJ-Gf.css`                    |   0.06 kB |   0.07 kB |      |

> 44 个 asset 合计 **2,647.66 kB raw**，首屏 3 个引用 **790.70 kB**（`chunk-report: 44 个 asset，合计 2647.66 kB；首屏 3 个引用，合计 790.70 kB`）。T23 memo 改动后哈希已轮换，T21 节的旧哈希表以当时构建为准。

### entry 构成（visualizer renderedLength 口径，合计 1,726.5 kB）

| 包 / 生态                                                             | renderedLength |
| --------------------------------------------------------------------- | -------------: |
| react-dom                                                             |       524.1 kB |
| antd（含 @rc-component/\* 227.2 + @ant-design/\* 91.9 + stylis 16.0） |       667.3 kB |
| react-router                                                          |       211.7 kB |
| axios                                                                 |       120.3 kB |
| @tanstack/query-core                                                  |        56.4 kB |
| react + jsx-runtime + scheduler                                       |         ~20 kB |

- 口径注：`renderedLength` 为 tree-shake 后、minify 前的模块代码长，与磁盘 raw（minify 后 780.91 kB）不可比绝对值，用于构成占比。
- 结论：entry = Shell（Sidebar/Header/ConfigProvider）运行必需的共享运行时，antd/react/router/query/axios 全为首屏真实依赖；页面代码与 echarts 均不在其中（T21 断言回归全绿）。

### 重复依赖检查（lockfile 全量扫描，含嵌套 node_modules）

- 共 **13 个包存在多版本**：仅 `@babel/runtime`（7.29.17 顶层 vs 8.1.5 嵌套于 `@rc-component/*`）为运行时可达；visualizer 实证 **dist 中只有顶层一份**（无任何 `*/node_modules/@babel/runtime` 路径进产物）→ 产物零重复。
- 其余 12 个（eslint-visitor-keys / ignore / semver / balanced-match / brace-expansion / emoji-regex / string-width / debug / minimatch / hookified / iconv-lite / needle）全部属 dev 工具链（eslint 系、npm CLI 系、`less → probe-image-size`、msw）→ 不进 bundle。
- 结论：**无重复依赖进产物，不处理**（记录即结）。

### polyfill 检查

- 无 `core-js` / `babel-polyfill` / `@vitejs/plugin-legacy` / browserslist 配置；`headers-polyfill` 仅为 MSW（测试时）传递依赖。
- `build.target: 'es2020'`（Vite 默认口径）只做语法降级、不注入 polyfill；`index.html` 仅一个 module script。
- 结论：**无不必要 polyfill**；不加 legacy 链路（双产物 + 首屏负担，且无目标浏览器数据支撑）。

### 重依赖加载策略复核

- **echarts 未回退**：`TrendChartCard` 挂载时 `import('./TrendChart')` → `TrendChart` 内 `import('echarts/core|charts|components|renderers')`；产物独立 chunk（`charts` 252.93 kB、`graphic` 145.82 kB 等）不进首屏，`tests/app/code-splitting.test.mjs` T21 AC-1② 断言本阶段回归全绿。
- **ProductThumb 口径确认**：`loading="lazy"` + `decoding="async"`，失败切换为同尺寸占位（行内 40 / Drawer 160，失败不改行高）——与 spec §4.3 已验收行为一致，零改动。

### 每项候选调整：收益 / 代价（AC-4）

| 候选调整                            | 潜在收益                                    | 代价                                                                     | 结论                           |
| ----------------------------------- | ------------------------------------------- | ------------------------------------------------------------------------ | ------------------------------ |
| `manualChunks` 拆 antd/react vendor | 长缓存命中（第三方升级不破业务 chunk 缓存） | 首屏字节不变（Shell 仍需全部下载）；配置与调试复杂度；无线上缓存命中数据 | **不做**（裁定 1：无测量支撑） |
| echarts 预加载 / 再拆               | 首屏无变化（已懒加载，进 Dashboard 才拉）   | 复杂度 + 可能提前拉取                                                    | **不做**                       |
| `@babel/runtime` 去重               | 产物已零重复                                | —                                                                        | 无需处置                       |
| legacy polyfill 链                  | 无目标浏览器证据                            | 双产物 + 首屏负担                                                        | **不做**                       |

**本阶段构建配置零调整**（唯一改动是分析工具接入本身，默认构建产物不变）。

### 波动与限制

- 体积为磁盘文件 raw / gzip（level 9 本地计算），非网络传输测量；visualizer `renderedLength` 为 minify 前口径。
- 同输入构建确定性可复现；无线上环境，不声称线上收益（L1）。

## T25 — 终版汇总（2026-12-17）

### 一句话结论

T21–T25 全部完成：**构建配置零调整**（T21/T24 记录即结、候选调整逐项记收益/代价后不做）；渲染侧按成对实测落地两处 memo 优化（T22 统计卡/活动卡、T23 虚拟列表）；`useDeferredValue` 架构判定不适用。报告、工具输出、断言测试齐备可复现；终态 `check.sh` 全绿 **258/258**（基线 248 + T22 5 例 + T23 3 例 + 其余批次增量）。

### 复现入口（总表）

| 目的                     | 命令                                                                                                                                                                             | 产出 / 对应章节                                            |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------- |
| 全门禁                   | `bash scripts/check.sh`                                                                                                                                                          | lint / typecheck / test / build / prettier / no-!important |
| chunk 体积表             | `npm run build && node scripts/chunk-report.mjs`                                                                                                                                 | 首屏 + 全量 assets 表（T21 / T24）                         |
| 构建分析                 | `ANALYZE=1 npm run build`                                                                                                                                                        | `docs/performance/rollup-visualizer.html`（T24，已提交）   |
| 渲染计数 + Profiler      | `node --experimental-test-module-mocks --import ./tests/helpers/register.mjs --test tests/integration/renderOptimization.test.mjs tests/integration/filterOptimization.test.mjs` | render/行数计数 + actualDuration 诊断输出（T22 / T23）     |
| 行为锚（三态/防抖/分包） | `npm test`（含 headless Chrome CDP 组）                                                                                                                                          | 258/258，锚点清单见 T23 节                                 |

### 前后对照总表（本批次全部优化决策）

| 阶段 | 对象                             | before（实测）                     | after（实测）        | 决策                         |
| ---- | -------------------------------- | ---------------------------------- | -------------------- | ---------------------------- |
| T21  | 首屏/路由级分包                  | main @ `a079977` = after（零改动） | 同                   | 记录即结                     |
| T22  | memo(StatCard)                   | 24 render（4 卡 × 6 次父更新）     | 4 render             | **做**                       |
| T22  | memo(RecentActivityCard)         | 6 render（内联 onToggle 击穿 6）   | 1 render（稳定引用） | **做**                       |
| T22  | memo(DashboardView)              | 真实状态迁移 0 bailout             | —                    | 不做                         |
| T23  | memo(VirtualProductList)         | 11 行/键击（5 键 55 行）           | 0 行（bailout）      | **做**                       |
| T23  | `useDeferredValue(keywordInput)` | 架构上无目标值（服务端过滤）       | —                    | 不适用                       |
| T24  | `manualChunks` 等 4 项候选       | —                                  | —                    | 均不做（见 T24 收益/代价表） |

### 波动与限制（汇总口径）

- **耗时数据**（T22/T23 `actualDuration`）：React dev 构建、node:test 无浏览器环境、单机单次采样——只作方向性参考，**不作普遍结论**；render 次数与行数计数为确定性断言，任何模式复现相同。
- **体积数据**：磁盘 raw / gzip（level 9 本地计算），非网络传输测量；同输入构建确定性可复现；visualizer `renderedLength` 为 minify 前口径，不与磁盘 raw 比绝对值。
- **浏览器组**：本机 Chrome 159 单实例 headless + CDP，几何/样式断言为该版本计算样式；无跨浏览器矩阵。
- **环境边界**：无线上环境、无真实网络（MSW）——不声称线上收益（L1），不把演示项目包装成真实线上经验。

### 未解决问题

1. **entry 780.91 kB（gzip 251.71 kB）**：构成已查明（antd 生态 / react-dom / react-router / axios，Shell 必需），拆 vendor 的长缓存收益需要线上缓存命中数据才能评估 → 候选保留，按裁定 1 待有数据再动（T24）。
2. **生产口径耗时测量未执行**：本批只有 dev 采样与确定性计数；生产路径 = `npm run build && vite preview` + React DevTools Profiler 录制（或 Playground「重复渲染」实验），留作后续手工补充。
3. **README 本地运行说明与测试基线数字核对** → 已移交独立单 BETE-32（裁定 5），本批不处理。
