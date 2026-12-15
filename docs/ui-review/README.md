# UI 视觉与可访问性回归记录（UI-04 ~ UI-08）

本目录保存 BETE-23 批次五个页面（Dashboard / 用户 / 商品 / Playground / 设置）的
实际检查记录，对应 AC-5：「1440/1024/768/390 四视口均有实际检查记录（未检查的
必须标明）保存于 `docs/ui-review/`」。

## 文件索引

| 文件                                               | 内容                                                                                               |
| -------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| [viewport-regression.md](./viewport-regression.md) | 六视口 × 五路由几何回归（溢出 / Header / 侧栏断点 / 唯一 h1）实测矩阵                              |
| [states-and-a11y.md](./states-and-a11y.md)         | Loading / Empty / Error / Success 状态、键盘焦点、可访问名称、文字对比度、reduced-motion、触控目标 |

## 检查方法

- **执行方式**：全部为自动化实测，随 `npm test` 一起运行，可复现：
  - `tests/integration/ui-regression.test.mjs` — 5 路由 × 6 视口几何 / a11y 回归 +
    1440 对比度抽样 + 键盘焦点 + 设置页交互 + reduced-motion（headless Chrome + CDP）；
  - `tests/integration/settings.test.mjs` — 设置页 SSR 结构、偏好持久化、窄屏样式（源码级）；
  - `tests/shell-acceptance.test.mjs` — Shell 断点几何（1440/1024/768/390）与工具链门禁；
  - 各页 `tests/integration/{dashboard,users,products,playground}.test.mjs` — 状态分支。
- **数值来源**：CDP 实时读取 `innerWidth` / `scrollWidth` / `getBoundingClientRect` /
  `getComputedStyle` / Chrome Accessibility 树，非目测估计。
- **基线分支**：`feat/ui-pages`（UI-08 提交前基线 `9e39be2`）。

## 视口集合（两处指令的并集）

- AC-5 原文要求：**1440 / 1024 / 768 / 390**；
- tech-lead 开工指令要求：**1920 / 1440 / 1376 / 768**。

两处并不一致，本记录取**并集共六个视口**（1920 / 1440 / 1376 / 1024 / 768 / 390），
两组要求均被覆盖，且与 spec §4 断点对齐：桌面 ≥1200（1920/1440/1376）、
平板 768–1199（1024/768）、移动 <768（390）。

## 已知项（记录在案，不在本批修复）

1. **折叠侧栏 5 个导航链接无可访问名称**（1024 / 768，aside=64 时）：
   `SidebarNav.tsx` 折叠分支把图标包在 `aria-hidden="true"` 容器内，Chrome
   Accessibility 树实测链接名为空字符串（`unnamedInNav=5`）。属 UI-02 遗留，
   超出 AC-5 / UI-08 范围，已在此记录，待 tech-lead 裁决是否另开 issue。
2. **antd Tabs 溢出按钮可访问名称为 "ellipsis"**（/playground）：
   按钮自身无文字，名称来自后代 `<span role="img" aria-label="ellipsis">` 的
   name-from-content，为 antd 内部实现，非本项目缺陷。

## 未检查项（AC-5 要求标明）

| 未检查项                   | 说明                                                                   |
| -------------------------- | ---------------------------------------------------------------------- |
| Firefox / Safari           | 仅 headless Chrome（`QA_CHROME_PATH`）实测，无跨浏览器结果             |
| 真机 / 触屏手势            | 全部为桌面 Chrome 模拟视口，无 iOS/Android 真机；触控尺寸为 CSS 计算值 |
| 深色主题                   | 范围裁决：深色为 Disabled「规划中」，仅浅色主题可检查                  |
| 200% 缩放 / 浏览器缩放重排 | 未执行                                                                 |
| 打印样式                   | 未执行                                                                 |
| 截图对比（像素级）         | 本记录为几何 / 计算样式 / AX 树数值，无像素级截图基线                  |
| 网络慢速 / 离线            | Loading 态为组件状态模拟（SSR 初始态 + 局部 role=status），非真实弱网  |

## 结果摘要（2026-12-14）

- `npm test`：**150 / 150 通过**（含 AC-7 lint / typecheck / prettier / vite build、
  AC-9 `!important` 零命中门禁）；
- 30 个 路由×视口 组合 `scrollWidth == innerWidth`（无横向溢出）；
- 五页 × 六视口 h1 唯一且文案正确；
- 对比度抽样（1440）全部 ≥ 4.5（WCAG AA）；
- reduced-motion 实测生效；焦点环 2px 实线可见。
