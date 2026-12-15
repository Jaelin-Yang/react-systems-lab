/**
 * UI-08 系统设置偏好（wireframe §5）：类型、出厂默认值与 localStorage 读写。
 * - 语义是「即时生效、无保存按钮」，直接读写 localStorage，不引入 Zustand
 *   （T06–T16 范围，届时由全局状态接管）；
 * - rsl:sidebar-collapsed 与 ShellLayout 共用同一键（Shell 侧约定 true/false
 *   字符串，见 ShellLayout.readStoredCollapsed；设置页保存的是「新会话初始值」）。
 */

/** 主题模式：本范围仅浅色主题（深色 Disabled·规划中），跟随系统仅记录偏好。 */
export type ThemeMode = 'light' | 'system';

/** 表格密度：映射 antd Table size（紧凑 small / 默认 middle / 宽松 large）。 */
export type TableDensity = 'compact' | 'default' | 'cozy';

export interface SettingsPrefs {
  /** 默认折叠侧栏（影响新会话的初始状态）。 */
  sidebarCollapsed: boolean;
  /** 主题模式。 */
  themeMode: ThemeMode;
  /** 表格密度。 */
  tableDensity: TableDensity;
}

/** 存储键（全部以 rsl: 前缀集中管理）。 */
export const SIDEBAR_COLLAPSED_KEY = 'rsl:sidebar-collapsed';
export const THEME_MODE_KEY = 'rsl:theme-mode';
export const TABLE_DENSITY_KEY = 'rsl:table-density';

/** 出厂默认值（「恢复默认」的基准）。 */
export const DEFAULT_PREFS: Readonly<SettingsPrefs> = Object.freeze({
  sidebarCollapsed: false,
  themeMode: 'light',
  tableDensity: 'default',
});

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

/** 存储不可用（隐私模式 / SSR）时返回 null，按出厂值降级。 */
function readKey(key: string): string | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeKey(key: string, value: string): void {
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(key, value);
  } catch {
    // 存储写入失败时静默降级：偏好仅在当前会话内存中保持。
  }
}

/** 读取全部偏好（非法值一律回落出厂值）。 */
export function loadPrefs(): SettingsPrefs {
  const collapsed = readKey(SIDEBAR_COLLAPSED_KEY);
  const theme = readKey(THEME_MODE_KEY);
  const density = readKey(TABLE_DENSITY_KEY);
  return {
    sidebarCollapsed:
      collapsed === 'true' || collapsed === 'false'
        ? collapsed === 'true'
        : DEFAULT_PREFS.sidebarCollapsed,
    themeMode: theme === 'system' || theme === 'light' ? theme : DEFAULT_PREFS.themeMode,
    tableDensity:
      density === 'compact' || density === 'default' || density === 'cozy'
        ? density
        : DEFAULT_PREFS.tableDensity,
  };
}

export function saveSidebarCollapsed(collapsed: boolean): void {
  writeKey(SIDEBAR_COLLAPSED_KEY, String(collapsed));
}

export function saveThemeMode(mode: ThemeMode): void {
  writeKey(THEME_MODE_KEY, mode);
}

export function saveTableDensity(density: TableDensity): void {
  writeKey(TABLE_DENSITY_KEY, density);
}

/** 恢复默认：三个键一并写回出厂值。 */
export function resetPrefs(): void {
  saveSidebarCollapsed(DEFAULT_PREFS.sidebarCollapsed);
  saveThemeMode(DEFAULT_PREFS.themeMode);
  saveTableDensity(DEFAULT_PREFS.tableDensity);
}
