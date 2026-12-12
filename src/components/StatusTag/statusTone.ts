import type { CSSProperties } from 'react';

/** 状态语义色（spec §2.2）；页面不得各自写色值，统一由本模块映射。 */
export type StatusTone = 'success' | 'warning' | 'error' | 'info' | 'default';

/**
 * spec §2.2 状态色映射表：文字色 = 语义色 token，底色 = 对应浅色背景 token
 * （#16A34A/#F0FDF4 等，见 tokens.css）。集中在此，页面禁止散写色值。
 * 独立成文件：react-refresh 要求组件文件只导出组件。
 */
export const STATUS_TONE_VARS: Record<StatusTone, CSSProperties> = {
  success: {
    color: 'var(--color-success)',
    backgroundColor: 'var(--color-success-bg)',
    borderColor: 'currentColor',
  },
  warning: {
    color: 'var(--color-warning)',
    backgroundColor: 'var(--color-warning-bg)',
    borderColor: 'currentColor',
  },
  error: {
    color: 'var(--color-error)',
    backgroundColor: 'var(--color-error-bg)',
    borderColor: 'currentColor',
  },
  info: {
    color: 'var(--color-info)',
    backgroundColor: 'var(--color-info-bg)',
    borderColor: 'currentColor',
  },
  default: {
    color: 'var(--color-default)',
    backgroundColor: 'var(--color-default-bg)',
    borderColor: 'currentColor',
  },
};
