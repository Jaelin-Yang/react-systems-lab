/**
 * T16 / AC-4：用户表单 Zod schema（校验唯一来源；antd Form rules 已整体移除）。
 * - 行为锚（迁移前 antd 规则，逐字对齐）：必填 / 邮箱格式 / 用户名唯一
 *   （trim 后比较、编辑时排除自身）/ 备注 ≤200 字；
 * - 校验顺序决定字段首条错误（zodResolver 取每字段第一条 issue，实测确认）：
 *   空值 → 必填文案；非空但不合法 → 格式 / 唯一文案；
 * - 表单值类型由 schema 推导（z.infer），UserFormModal 再导出为
 *   UserFormValues —— schema 与类型同源，一致性由 tsc 保证。
 */
import { z } from 'zod';
import { ROLE_OPTIONS } from './userLabels';
import type { UserRole } from '@/api/users';

export interface CreateUserFormSchemaOptions {
  /** 已存在用户名（唯一性校验）。 */
  existingUsernames: string[];
  /** 编辑目标用户名（唯一性排除自身）；null = 新增。 */
  editingUsername?: string | null;
}

/**
 * 角色枚举以 ROLE_OPTIONS 为唯一来源：与 UserRole 类型、Select 选项自动一致。
 * 非空收窄替代 as 断言：z.enum 需要至少一个值，空数组时显式抛错而非断言出假元组。
 */
function toRoleEnumValues(options: typeof ROLE_OPTIONS): [UserRole, ...UserRole[]] {
  if (options.length === 0) {
    throw new Error('ROLE_OPTIONS 不能为空：角色枚举是表单 role 校验的唯一来源');
  }
  return [options[0].value, ...options.slice(1).map((option) => option.value)];
}

const ROLE_VALUES = toRoleEnumValues(ROLE_OPTIONS);

export function createUserFormSchema({
  existingUsernames,
  editingUsername = null,
}: CreateUserFormSchemaOptions) {
  return z.object({
    username: z
      .string()
      .trim()
      .min(1, '请输入用户名')
      .min(2, '用户名至少 2 个字符')
      .refine(
        (value) => !existingUsernames.some((name) => name === value && name !== editingUsername),
        '用户名已存在',
      ),
    email: z.string().trim().min(1, '请输入邮箱').email('邮箱格式不正确'),
    role: z.enum(ROLE_VALUES, { message: '请选择角色' }),
    status: z.boolean(),
    note: z.string().max(200, '备注最多 200 字'),
  });
}

/** 表单值类型：由 schema 推导（schema 与类型一致由 tsc 保证）。 */
export type UserFormValues = z.infer<ReturnType<typeof createUserFormSchema>>;
