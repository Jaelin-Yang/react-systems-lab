# 状态覆盖与可访问性实测（Loading / Empty / Error / Success + a11y）

- **日期**：2026-12-14
- **来源**：`npm test`（136/136 通过）内以下套件的真实用例名与 CDP 实测数值——
  `tests/integration/{dashboard,users,products,playground,settings,ui-regression}.test.mjs`、
  `tests/shell-acceptance.test.mjs`。

## 一、状态覆盖（Loading / Empty / Error / Success）

### Dashboard（`/`）

| 状态            | 检查用例                                                   | 结果       |
| --------------- | ---------------------------------------------------------- | ---------- |
| Loading         | `AC-1: 首屏骨架（DashboardPage SSR 初始态）`               | ✓ SSR 骨架 |
| Loading（局部） | `AC-1: 图表区局部加载只影响图表（role=status 趋势加载中）` | ✓          |
| Empty           | `AC-1: 趋势空态仅替换图表区，统计卡与活动不受影响`         | ✓          |
| Empty           | `AC-1: 活动空态展示 EmptyState，统计卡仍在`                | ✓          |
| Error           | `AC-1: 趋势错误态仅替换图表区，含重试与请求路径`           | ✓          |
| Success         | `AC-1: 刷新 loading 防重复 + aria-live 播报刷新结果`       | ✓          |

### 用户（`/users`）

| 状态                        | 检查用例                                                          | 结果 |
| --------------------------- | ----------------------------------------------------------------- | ---- |
| Loading                     | `AC-10: UsersPage SSR 首屏 = 表格骨架（role=status + 唯一 h1）`   | ✓    |
| Empty                       | `AC-2: 无数据且无筛选 →「暂无用户」+ 新建用户`                    | ✓    |
| Empty（筛选）               | `AC-2: 筛选无结果 → 表格内「无匹配用户」+ 清除筛选`               | ✓    |
| Error                       | `AC-2: 列表接口失败 → 错误态（人话 + 技术细节 + 重试）`           | ✓    |
| Success（提交失败保留输入） | `AC-2: 编辑回填 + 提交失败错误留在弹窗内（role=alert，保留输入）` | ✓    |
| Success（提交中）           | `AC-2: 提交中确认按钮 loading，关闭入口禁用`                      | ✓    |

### 商品（`/products`）

| 状态          | 检查用例                                                             | 结果 |
| ------------- | -------------------------------------------------------------------- | ---- |
| Loading       | `AC-10 / 首屏骨架: ProductsPage SSR（唯一 h1 + role=status + 播报）` | ✓    |
| Empty / Error | `AC-3: 空态与错误态`                                                 | ✓    |
| 图片失败占位  | `AC-3: 图片规则 — 懒加载 + 失败占位固定尺寸`                         | ✓    |

### Playground（`/playground`）

| 状态           | 检查用例                                                               | 结果 |
| -------------- | ---------------------------------------------------------------------- | ---- |
| 状态机（六态） | `AC-4: 状态分支 — 运行中 / 已完成 / 部分失败 / 失败 / 已停止 / 未运行` | ✓    |
| 空占位         | `PlaygroundPage：唯一 h1 + 实验 Tabs + 空结果占位`                     | ✓    |
| Success 播报   | `AC-4: 运行播报 role="status"（aria-live，spec §6）`                   | ✓    |
| 图片三态       | `AC-4: 图片实验 — 三态图片栅格（正常/慢/失效，无网络依赖）`            | ✓    |

### 设置（`/settings`）

| 状态                    | 检查用例                                                                                            | 结果                                                                                                                                                                            |
| ----------------------- | --------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Success（变更反馈）     | `AC-5: 设置页交互 — 即时生效 + localStorage 持久化 + message 反馈 + 恢复默认二次确认`（浏览器实测） | ✓ CDP 实测：主题切换 `stored=system`、侧栏折叠预览同步、密度 `attr=compact`、恢复默认后 `{"modalClosed":true,"themeLight":true,"sideExpanded":true,"densityDefault":"default"}` |
| Success（源码级）       | `AC-5: 每次变更 message「已应用」+ 恢复默认「已恢复默认」（源码级）`                                | ✓                                                                                                                                                                               |
| Loading / Empty / Error | 不适用                                                                                              | 设置页无异步请求、无列表数据、无接口错误分支——**如实标注为不适用**，其 Success 分支即全部状态                                                                                   |

## 二、键盘焦点（`AC-5: 键盘焦点 — Tab 首站 skip-link 可见 + 2px 实线焦点环，继续 Tab 进入页面`）

五页一致（CDP 实测）：

| Tab | 元素                         | 实测值                                                           |
| --- | ---------------------------- | ---------------------------------------------------------------- |
| #1  | `.skip-link`「跳转到主内容」 | `rectTop=8`（视口内可见）、`outline: solid 2px rgb(37, 99, 235)` |
| #2  | 首个导航链接（Dashboard）    | `rectTop=76`、`outline: solid 2px rgb(147, 197, 253)`            |

源码级交叉验证：`AC-5: NavLink + aria-current + hover/focus-visible 三态样式与 skip-link`、
`--sidebar-focus-ring: #93c5fd`、`--blue-600: #2563eb`（shell-acceptance）。

## 三、可访问名称（CDP Accessibility 树）

| 元素                                                            | 实测                                                                                                                                  |
| --------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| 每页 h1                                                         | 唯一、文案正确（见 viewport-regression.md）                                                                                           |
| 展开侧栏 5 导航链接（≥1200 / 390 Drawer）                       | 有名 ✓                                                                                                                                |
| 折叠侧栏 5 导航链接（1024 / 768）                               | **空名（已知项）**：Chrome AX 实测 `name=""`，图标在 `aria-hidden` 容器内；UI-02 遗留，超 UI-08 范围，记录待 tech-lead 裁决           |
| antd Tabs 溢出按钮（/playground）                               | `name="ellipsis"`（后代 `role=img` name-from-content，antd 内部）                                                                     |
| 设置页控件                                                      | Radio.Group `aria-labelledby`、Switch `aria-label="默认折叠侧栏"`、Select `aria-label="表格密度"` 均实测存在（`unnamedOutsideNav=0`） |
| 隐藏/装饰元素（opacity:0、visibility:hidden、aria-hidden 子树） | 不计入未命名统计（启发式已排除，Input 清除图标实测 `visibility:hidden`）                                                              |

## 四、文字对比度（1440 实测，WCAG AA 正文 ≥4.5）

`AC-5: 5 路由 × 6 视口几何回归…+ 1440 对比度抽样` 输出：

| 角色                            | 实测比      | 前景色                       | 页面                                   |
| ------------------------------- | ----------- | ---------------------------- | -------------------------------------- |
| h1                              | **13.6776** | `rgb(31, 41, 55)`            | 五页一致                               |
| 正文段落                        | **4.5046**  | `rgb(107, 114, 128)`         | 五页一致                               |
| 选中导航项                      | **5.1686**  | `rgb(255, 255, 255)`（蓝底） | 五页一致                               |
| 主按钮（白字蓝底）              | **5.1686**  | `rgb(255, 255, 255)`         | `/` `/users` `/products` `/playground` |
| 主按钮（/settings「恢复默认」） | **14.6791** | `rgb(31, 41, 55)`            | `/settings`                            |

全部 ≥ 4.5。抽样点为每页 h1 / 正文 / 选中导航 / 首个主按钮。

## 五、reduced-motion（`AC-5: reduced-motion — emulate 后 transition-duration 收敛到 0.01ms`）

CDP `Emulation.setEmulatedMedia({features:[{name:'prefers-reduced-motion',value:'reduce'}]})`
前后页面最大 `transition-duration`：

| 条件               | 实测最大 transition-duration |
| ------------------ | ---------------------------- |
| 默认               | **300ms**                    |
| reduce             | **0.01ms** ✓                 |
| 恢复 no-preference | **300ms** ✓                  |

## 六、触控目标（390，`AC-5: 设置页交互…` 附带实测）

| 控件        | 实测                                                          |
| ----------- | ------------------------------------------------------------- |
| 外观单选 ×3 | 高度 `[36, 36, 36]` ✓ ≥36                                     |
| Switch 本体 | 高度 22px，但伪元素命中区扩展后 `switchHitAbove=true`（≥36）✓ |
| 密度 Select | 高度 36 ✓                                                     |

源码级断言：`AC-5: 窄屏可用 — 双栏堆叠 / 触控 ≥36px（源码级 less 断言）`。

## 七、门禁（同一次 `npm test` 内通过）

- `AC-9: grep -rn "!important" src/ 零命中`
- `AC-7: npm run lint 通过` / `AC-7: npm run typecheck 通过` /
  `AC-7: npx prettier --check . 通过` / `AC-7: vite build 通过`
- `npm test`：136 tests / 136 pass / 0 fail
