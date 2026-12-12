import type { ThemeConfig } from 'antd';

/**
 * Ant Design 全局主题（Design Token）。
 * 数值来源：docs/ui-design-spec.md §2.11 映射表（UI-00 唯一设计依据）；
 * 与 src/styles/tokens.css 中的同名 CSS 变量一一对应，修改任一处需同步另一处
 * （校验：node scripts/verify-theme.ts）。
 *
 * 统一在 ConfigProvider（src/main.tsx）注入，业务组件不再逐页覆盖默认样式。
 * 深色侧栏 / 深色日志面板是自定义 CSS（tokens.css），不进 antd token（§2.11）。
 */
export const antdTheme: ThemeConfig = {
  token: {
    // ── 颜色（§2.11 ✅ 基线）──
    colorPrimary: '#2563EB',
    colorInfo: '#2563EB', // antd 默认 #1677FF，跟随主色保持一致
    colorSuccess: '#16A34A',
    colorWarning: '#F59E0B',
    colorError: '#DC2626',
    colorText: '#1F2937',
    colorTextSecondary: '#6B7280',
    colorBgLayout: '#F5F7FA',
    colorBgContainer: '#FFFFFF',
    colorBorder: '#E5E7EB',
    // ── 颜色（§2.11 ➕ UI-01 新增）──
    colorPrimaryHover: '#1D4ED8', // §2.1 blue-700「主色 Hover/Active」+ §5.3 主按钮 Hover；antd 派生 #4F8AF7 不符，显式覆盖（§2.11 表未列，按 §5.3 补）
    colorTextTertiary: '#9CA3AF', // 弱文字（仅 placeholder / 非关键）
    colorBgElevated: '#FFFFFF', // Modal / Dropdown / Popover 背景（不随灰化）
    colorBgSpotlight: '#1F2937', // Tooltip 深色底，白字
    colorSplit: '#E5E7EB', // 必须覆盖：antd 默认 rgba(5,5,5,0.06)（BETE-18 偏差 2）
    colorBorderSecondary: '#F5F7FA', // 最弱分割线（对应 --border-color-light）
    // ── 尺寸（§2.7 圆角三档全部显式写死，不留派生歧义）──
    borderRadius: 8,
    borderRadiusSM: 6, // 显式（antd 派生值恰为 6，仍写死防主题改动漂移）
    borderRadiusLG: 8, // 显式锁定 8，修正卡片实测 10px 偏差（BETE-18 偏差 1）
    fontSize: 14, // 正文 / 控件基准（§2.5）
    // ── 字体（§8 第 3 项：等宽 token 与 --font-family-mono 对齐，getDesignToken 实测确认）──
    fontFamilyCode:
      "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', monospace",
    // ── 阴影三档（§2.9：boxShadow→lg、Secondary→md、Tertiary→sm）──
    boxShadow: '0 16px 48px -8px rgba(15, 23, 42, 0.18)',
    boxShadowSecondary: '0 4px 16px -2px rgba(15, 23, 42, 0.10)',
    boxShadowTertiary: '0 1px 2px 0 rgba(15, 23, 42, 0.06)',
  },
  components: {
    // §5.3 次按钮 Hover 底 = gray-50（antd 默认白底不符；§2.11 表未列，按 §5.3 补）
    Button: { defaultHoverBg: '#F9FAFB' },
    // ── 弹层圆角 10px（§2.7 / §2.11 ➕）：token 名经 getDesignToken + 样式抽取实测确认 ──
    // Modal：genModalStyle 用 token.borderRadiusLG（modal/style index.js:108/124）
    Modal: { borderRadiusLG: 10 },
    // Dropdown：浮层菜单用 token.borderRadiusLG（dropdown/style index.js:150）
    Dropdown: { borderRadiusLG: 10 },
    // Popover：内容容器用 borderRadiusLG（popover/style index.js:66）
    Popover: { borderRadiusLG: 10 },
    // Drawer：antd 6.7.3 面板样式无圆角 token（仅关闭按钮 borderRadiusSM），
    // 此处保持类型占位无渲染效果；面板圆角走全局 .ant-drawer-content-wrapper
    // 规则（见 global.css）。
    Drawer: { borderRadiusLG: 10 },
  },
};
