/**
 * 用户域展示文案（T18）：角色/状态的中文标签与下拉选项。
 *  - 纯 UI 文案（非数据），随 placeholderData.ts 删除迁入本文件；
 *  - 枚举类型来自接口契约 src/api/users.ts —— 标签与类型同源，缺键由 tsc 保证。
 */
import type { UserRole, UserStatus } from '@/api/users';

/** 角色 → 中文文案。 */
export const ROLE_LABELS: Record<UserRole, string> = {
  admin: '管理员',
  editor: '编辑',
  viewer: '只读',
};

/** 状态 → 中文文案（spec §2.2：文字必现，不以颜色单独传达）。 */
export const STATUS_LABELS: Record<UserStatus, string> = {
  active: '正常',
  disabled: '禁用',
};

/** 角色下拉选项。 */
export const ROLE_OPTIONS: { value: UserRole; label: string }[] = (
  Object.keys(ROLE_LABELS) as UserRole[]
).map((value) => ({ value, label: ROLE_LABELS[value] }));

/** 状态下拉选项。 */
export const STATUS_OPTIONS: { value: UserStatus; label: string }[] = (
  Object.keys(STATUS_LABELS) as UserStatus[]
).map((value) => ({ value, label: STATUS_LABELS[value] }));
