/**
 * 用户管理页面级演示数据（UI-05）。
 *
 * 页面级演示数据（AC-6），非接口返回、非 MSW Mock 文件、不走 service 层；
 * 页面不得 import 任何 mock 数据文件。T17–T20 数据接入时整体替换。
 */

/** 角色枚举（演示）。 */
export type UserRole = 'admin' | 'editor' | 'viewer';

/** 账号状态枚举（演示）。 */
export type UserStatus = 'active' | 'disabled';

/** 用户记录（页面级演示结构，字段与 T18 CRUD 接口约定对齐）。 */
export interface DemoUser {
  id: string;
  username: string;
  email: string;
  role: UserRole;
  status: UserStatus;
  /** YYYY-MM-DD HH:mm（用于创建时间排序展示）。 */
  createdAt: string;
  note: string;
}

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

/** 12 条演示用户（覆盖角色/状态组合与分页场景）。 */
export const DEMO_USERS: DemoUser[] = [
  {
    id: 'u-01',
    username: '张三',
    email: 'zhangsan@example.com',
    role: 'admin',
    status: 'active',
    createdAt: '2025-01-02 09:15',
    note: '平台初始管理员。',
  },
  {
    id: 'u-02',
    username: '李四',
    email: 'lisi@example.com',
    role: 'editor',
    status: 'disabled',
    createdAt: '2025-03-11 14:40',
    note: '休假中，临时停用。',
  },
  {
    id: 'u-03',
    username: '王五',
    email: 'wangwu@example.com',
    role: 'viewer',
    status: 'active',
    createdAt: '2025-03-22 10:05',
    note: '',
  },
  {
    id: 'u-04',
    username: '赵六',
    email: 'zhaoliu@example.com',
    role: 'editor',
    status: 'active',
    createdAt: '2025-04-08 16:20',
    note: '负责商品内容审核。',
  },
  {
    id: 'u-05',
    username: '孙七',
    email: 'sunqi@example.com',
    role: 'viewer',
    status: 'disabled',
    createdAt: '2025-05-19 11:32',
    note: '账号异常，待核查。',
  },
  {
    id: 'u-06',
    username: '周八',
    email: 'zhouba@example.com',
    role: 'admin',
    status: 'active',
    createdAt: '2025-06-01 08:50',
    note: '运维值班组。',
  },
  {
    id: 'u-07',
    username: '吴九',
    email: 'wujiu@example.com',
    role: 'editor',
    status: 'active',
    createdAt: '2025-07-15 13:07',
    note: '',
  },
  {
    id: 'u-08',
    username: '郑十',
    email: 'zhengshi@example.com',
    role: 'viewer',
    status: 'active',
    createdAt: '2025-08-23 17:45',
    note: '只读审计账号。',
  },
  {
    id: 'u-09',
    username: '陈晓',
    email: 'chenxiao@example.com',
    role: 'editor',
    status: 'active',
    createdAt: '2025-09-04 09:58',
    note: '',
  },
  {
    id: 'u-10',
    username: '林岚',
    email: 'linlan@example.com',
    role: 'viewer',
    status: 'disabled',
    createdAt: '2025-10-12 15:26',
    note: '离职交接中。',
  },
  {
    id: 'u-11',
    username: '黄澈',
    email: 'huangche@example.com',
    role: 'admin',
    status: 'active',
    createdAt: '2025-11-30 10:11',
    note: '安全审计负责人。',
  },
  {
    id: 'u-12',
    username: '徐澜',
    email: 'xulan@example.com',
    role: 'editor',
    status: 'active',
    createdAt: '2025-12-21 19:03',
    note: '',
  },
];

/** 列表加载分支（演示开关；T17 接入后由请求状态替换）。 */
export interface DemoStates {
  list: 'ready' | 'error';
}

export const DEMO_STATES: DemoStates = { list: 'ready' };

/**
 * 演示用「服务端失败」规则：用户名以此前缀提交时模拟保存失败
 * （表单内错误提示 + 保留输入，spec §5.3 Error/提交失败保留输入）。
 */
export const DEMO_SAVE_FAIL_PREFIX = 'fail';
