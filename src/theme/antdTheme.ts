import type { ThemeConfig } from 'antd';

/**
 * Ant Design 全局主题（Design Token）。
 * 数值来源：PROJECT_PLAN.md 3.1 视觉规范；与 src/styles/tokens.css 中的
 * 同名 CSS 变量一一对应，修改任一处需同步另一处。
 *
 * 统一在 ConfigProvider（src/main.tsx）注入，业务组件不再逐页覆盖默认样式。
 */
export const antdTheme: ThemeConfig = {
  token: {
    // 颜色（3.1）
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
    // 尺寸（3.1）：卡片圆角约 8px（antd 默认 6）
    borderRadius: 8,
  },
};
