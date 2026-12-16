/**
 * T20 / 裁定 4：设置页表单的单一 Zod schema —— 类型与校验的单一来源。
 * - 表单值类型由 schema 推导（z.infer）：SettingsPage 的单 useForm 以它为泛型，
 *   页面不再另行定义表单类型；
 * - store 的 SettingsPrefs（src/stores/prefsStore）与本 schema 结构一致：
 *   feature → stores 单向（docs/feature-boundaries.md），schema 不能反向成为
 *   store 的类型源 —— 两侧同构由 tsc 在赋值点保证：defaultValues ← prefs、
 *   setter ← 表单值，任一侧字段漂移即编译失败；
 * - 校验为枚举 / 布尔收窄：越界值（如 dark 主题、未知密度）拒绝写入 prefsStore。
 */
import { z } from 'zod';

export const settingsPrefsSchema = z.object({
  /** 主题模式：本范围仅浅色 / 跟随系统（深色 Disabled·规划中）。 */
  themeMode: z.enum(['light', 'system']),
  /** 默认折叠侧栏。 */
  sidebarCollapsed: z.boolean(),
  /** 表格密度（紧凑 / 默认 / 宽松）。 */
  tableDensity: z.enum(['compact', 'default', 'cozy']),
});

/** 表单值类型：由 schema 推导（schema 与类型一致由 tsc 保证）。 */
export type SettingsPrefsValues = z.infer<typeof settingsPrefsSchema>;
