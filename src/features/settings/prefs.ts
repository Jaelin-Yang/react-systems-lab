/**
 * UI-08 系统设置偏好（wireframe §5）：视图常量与 store 再导出。
 * - T14 起状态与持久化在 `@/stores/prefsStore`（Zustand + persist，
 *   三个 legacy 存储键由 store 的适配器统一读写，本文件不再直接碰存储）；
 * - 类型与出厂默认值从 store 再导出，避免 features 与 stores 双处定义
 *   （feature → stores 单向，见 docs/feature-boundaries.md）；
 * - 语义不变：即时生效、无保存按钮（避免「已修改未保存」双态）。
 */
import type { SettingsPrefs, TableDensity, ThemeMode } from '@/stores/prefsStore';

export type { SettingsPrefs, TableDensity, ThemeMode };
export { DEFAULT_PREFS } from '@/stores/prefsStore';

export interface DensityOption {
  value: TableDensity;
  label: string;
  /** 映射 antd Table size。 */
  antdSize: 'small' | 'middle' | 'large';
}

/** 密度选项（Select options 与预览标签共用）。 */
export const DENSITY_OPTIONS: DensityOption[] = [
  { value: 'compact', label: '紧凑', antdSize: 'small' },
  { value: 'default', label: '默认', antdSize: 'middle' },
  { value: 'cozy', label: '宽松', antdSize: 'large' },
];

/** 密度值 → 展示标签。 */
export function densityLabel(density: TableDensity): string {
  return DENSITY_OPTIONS.find((option) => option.value === density)?.label ?? '默认';
}
