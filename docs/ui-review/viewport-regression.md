# 六视口 × 五路由几何回归实测

- **日期**：2026-12-14
- **套件**：`tests/integration/ui-regression.test.mjs`（test 名：
  `AC-5: 5 路由 × 6 视口几何回归（溢出/唯一 h1/Header/断点/可访问名称）+ 1440 对比度抽样`）
- **方式**：headless Chrome + CDP，`vite dev` 起服后逐页逐视口读取实际数值。
- **Shell 断点补充**：`tests/shell-acceptance.test.mjs` 的
  `AC-8: 四视口计算样式实测（1440/1024/768/390，附真实数值）` 交叉验证。

## 视口期望（spec §4）

| 断点          | 视口               | aside 宽               | 汉堡按钮 |
| ------------- | ------------------ | ---------------------- | -------- |
| 桌面 ≥1200    | 1920 / 1440 / 1376 | 220                    | 否       |
| 平板 768–1199 | 1024 / 768         | 64（折叠，图标轨）     | 否       |
| 移动 <768     | 390                | 0（隐藏，Drawer 导航） | 是       |

## 逐组合实测（2026-12-14，`npm test` 输出）

全部 30 个组合：`scrollWidth == innerWidth`（**无横向溢出**）、
`headerHeight = 64`、`headerPosition = sticky`、`h1Count = 1`。

### 横向溢出 / Header / 侧栏 / 汉堡

| 路由          | 断言                    | 1920                      | 1440  | 1376  | 1024  | 768   | 390      |
| ------------- | ----------------------- | ------------------------- | ----- | ----- | ----- | ----- | -------- |
| `/`           | scrollWidth==innerWidth | ✓                         | ✓     | ✓     | ✓     | ✓     | ✓        |
| `/users`      | 同上                    | ✓                         | ✓     | ✓     | ✓     | ✓     | ✓        |
| `/products`   | 同上                    | ✓                         | ✓     | ✓     | ✓     | ✓     | ✓        |
| `/playground` | 同上                    | ✓                         | ✓     | ✓     | ✓     | ✓     | ✓        |
| `/settings`   | 同上                    | ✓                         | ✓     | ✓     | ✓     | ✓     | ✓        |
| 全部          | asideWidth              | 220                       | 220   | 220   | 64    | 64    | 0        |
| 全部          | hamburgerShown          | false                     | false | false | false | false | **true** |
| 全部          | headerHeight / position | 64 / sticky（六视口一致） |       |       |       |       |          |

### main 内容高度（px，`getBoundingClientRect` 实测）

| 路由 \ 视口              | 1920 | 1440 | 1376 | 1024 | 768  | 390  |
| ------------------------ | ---- | ---- | ---- | ---- | ---- | ---- |
| `/` Dashboard            | 1016 | 836  | 704  | 734  | 960  | 1037 |
| `/users` 用户管理        | 1016 | 836  | 704  | 704  | 960  | 780  |
| `/products` 商品管理     | 1016 | 836  | 704  | 704  | 960  | 780  |
| `/playground` Playground | 1326 | 1326 | 1326 | 1348 | 1390 | 1599 |
| `/settings` 系统设置     | 1016 | 836  | 704  | 1014 | 1014 | 1110 |

### 唯一 h1（文案实测）

| 路由          | h1 文案                | 六视口 h1Count |
| ------------- | ---------------------- | -------------- |
| `/`           | Dashboard              | 1（全部）      |
| `/users`      | 用户管理               | 1（全部）      |
| `/products`   | 商品管理               | 1（全部）      |
| `/playground` | Engineering Playground | 1（全部）      |
| `/settings`   | 系统设置               | 1（全部）      |

### 可访问名称（unnamed 计数）

| 视口               | unnamedInNav | unnamedOutsideNav | 说明                                             |
| ------------------ | ------------ | ----------------- | ------------------------------------------------ |
| 1920 / 1440 / 1376 | 0            | 0                 | 干净                                             |
| 1024 / 768         | **5**        | 0                 | 已知项：折叠侧栏 5 个导航链接无名称（见 README） |
| 390                | 0            | 0                 | 侧栏隐藏，Drawer 未展开时无额外元素              |

## 修复记录（本批引入回归后自纠）

- **/users @ 768 曾横向溢出（document 981px > 768）**：根因是列表骨架
  `.head` 使用固定 px 网格（6 列合计 ≈850px），在 ~622px 容器内装不下；
  真实 antd 表格本身收敛正常。已改为 `minmax(0, Nfr)` 等比列 +
  单元格 `min-width: 0` 截断（`src/features/users/UsersSkeleton.module.less`），
  修复后 30 组合全部无溢出（本表即修复后实测）。

## 交叉验证（shell-acceptance AC-8，四视口）

```
desktop1440: {"innerWidth":1440,"scrollWidth":1440,"headerHeight":64,"headerPosition":"sticky","headerShadow":"none","mainLeft":220,"asideWidth":220,"hamburgerShown":false,"selectedBg":"rgb(37, 99, 235)"}
laptop1024:  {"innerWidth":1024,"scrollWidth":1024,"headerHeight":64,"headerPosition":"sticky","headerShadow":"none","mainLeft":64,"asideWidth":64,"hamburgerShown":false,"selectedBg":"rgb(37, 99, 235)"}
tablet768:   {"innerWidth":768,"scrollWidth":768,"headerHeight":64,"headerPosition":"sticky","headerShadow":"none","mainLeft":64,"asideWidth":64,"hamburgerShown":false,"selectedBg":"rgb(37, 99, 235)"}
mobile390:   {"innerWidth":390,"scrollWidth":390,"headerHeight":64,"headerPosition":"sticky","headerShadow":"none","mainLeft":0,"asideWidth":0,"hamburgerShown":true,"selectedBg":null}
```

`mainLeft` 与 asideWidth 同步让位（220/64/64/0），选中态蓝 `#2563EB`
（390 下侧栏隐藏故为 null，由 Drawer 内导航承担）。
