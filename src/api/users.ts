/**
 * 用户域 service（T18 / AC-3）：类型 + 请求函数，统一走 client.ts 单一入口。
 *  - 页面/组件不直接发请求，也不 import Mock —— 数据一律经 HTTP（MSW 或真实后端）；
 *  - 本层不写 UI 逻辑、不碰缓存 —— 缓存编排在 features/users/hooks/queries.ts；
 *  - 枚举值与页面展示文案（userLabels.ts）一致，本文件是接口契约的唯一来源。
 */
import { del, get, post, put } from './client';
import type { ApiRequestConfig } from './types';

export type UserRole = 'admin' | 'editor' | 'viewer';

export type UserStatus = 'active' | 'disabled';

/** 用户（接口返回结构；字段与页面展示约定对齐）。 */
export interface User {
  id: string;
  username: string;
  email: string;
  role: UserRole;
  status: UserStatus;
  /** YYYY-MM-DD HH:mm（创建时间排序展示）。 */
  createdAt: string;
  note: string;
}

/** 列表查询参数：搜索 / 筛选 / 排序 / 分页 —— 整体进 Query Key（AC-3 不串缓存）。 */
export interface UserListParams {
  /** 搜索关键词（匹配 username / email）。 */
  q?: string;
  role?: UserRole;
  status?: UserStatus;
  /** 创建时间排序（缺省 = 种子默认顺序）。 */
  sortOrder?: 'ascend' | 'descend';
  /** 页码（1 起）。 */
  page?: number;
  pageSize?: number;
}

/** 列表分页结果。 */
export interface UserListResult {
  items: User[];
  /** 筛选后总数（分页展示用）。 */
  total: number;
  page: number;
  pageSize: number;
}

/** 新增入参（id / createdAt 由服务端生成）。 */
export interface UserCreateInput {
  username: string;
  email: string;
  role: UserRole;
  status: UserStatus;
  note?: string;
}

/** 更新入参：字段级部分更新。 */
export type UserUpdateInput = Partial<UserCreateInput>;

const USERS_PATH = '/api/users';

/** 列表：搜索 / 筛选 / 排序 / 分页经 query string 下发。 */
export function getUsers(
  params: UserListParams = {},
  config?: ApiRequestConfig,
): Promise<UserListResult> {
  return get<UserListResult>(USERS_PATH, { ...config, params });
}

export function createUser(input: UserCreateInput, config?: ApiRequestConfig): Promise<User> {
  return post<User>(USERS_PATH, { ...config, data: input });
}

export function updateUser(
  id: string,
  patch: UserUpdateInput,
  config?: ApiRequestConfig,
): Promise<User> {
  return put<User>(`${USERS_PATH}/${id}`, { ...config, data: patch });
}

/** 删除：成功返回空 data；未命中 404。 */
export function deleteUser(id: string, config?: ApiRequestConfig): Promise<void> {
  return del<void>(`${USERS_PATH}/${id}`, config);
}
