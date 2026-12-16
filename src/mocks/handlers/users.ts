/**
 * 用户 MSW 端点（T18 / AC-3）：列表（搜索/筛选/排序/分页）+ CRUD。
 *  - 每次 createUsersHandler() 新建内存 store（种子副本）——
 *    browser worker 与 node 测试 server 各自隔离，互不污染；
 *  - 保存失败样本：用户名以 `fail` 开头 → 400（迁移前页面演示规则的服务端化，
 *    表单内 role=alert + 保留输入的交互不变）；重复用户名同样 400 拒绝；
 *  - 信封与 404 结构与 api/types.ts、api/parse.ts 约定一致。
 */
import { http, HttpResponse } from 'msw';
import type {
  User,
  UserCreateInput,
  UserRole,
  UserListParams,
  UserListResult,
  UserStatus,
  UserUpdateInput,
} from '../../api/users';
import type { ApiEnvelope } from '../../api/types';
import { usersSeed } from '../data/users';

export const USERS_PATH = '/api/users';

const DEFAULT_PAGE = 1;
const DEFAULT_PAGE_SIZE = 10;

/** 迁移前演示规则：此前缀用户名提交时模拟服务端校验失败（保留输入场景）。 */
export const SAVE_FAIL_PREFIX = 'fail';

const ROLE_VALUES = new Set<string>(['admin', 'editor', 'viewer']);
const STATUS_VALUES = new Set<string>(['active', 'disabled']);

/** 校验后收窄为枚举（非法 query 值直接忽略，回落「不过滤」）。 */
function readEnum<T extends string>(allowed: Set<string>, raw: string | null): T | undefined {
  return raw !== null && allowed.has(raw) ? (raw as T) : undefined;
}

/** 正整数解析（缺失/非法回落默认值）。 */
function readPositiveInt(raw: string | null, fallback: number): number {
  if (raw === null) return fallback;
  const value = Number.parseInt(raw, 10);
  return Number.isFinite(value) && value > 0 ? value : fallback;
}

const badRequest = (message: string) =>
  HttpResponse.json<ApiEnvelope<User | null>>(
    { code: 'VALIDATION_FAILED', message, data: null },
    { status: 400 },
  );

interface UserStore {
  list(params: UserListParams): UserListResult;
  create(input: UserCreateInput): User | ApiEnvelope<User | null>;
  update(id: string, patch: UserUpdateInput): User | undefined;
  remove(id: string): boolean;
}

/** 内存 store：不可变更新（每次写回新数组），读写均在 handler 内同步完成。 */
function createUserStore(): UserStore {
  let items = usersSeed;
  let nextId = items.length + 1;

  const validateSave = (username: string, excludeId?: string): string | null => {
    if (username.startsWith(SAVE_FAIL_PREFIX)) {
      return '保存失败：服务端校验未通过，请调整后重试。';
    }
    if (items.some((u) => u.username === username && u.id !== excludeId)) {
      return '用户名已存在';
    }
    return null;
  };

  return {
    list(params) {
      const page = params.page ?? DEFAULT_PAGE;
      const pageSize = params.pageSize ?? DEFAULT_PAGE_SIZE;

      let filtered = items;
      const q = params.q?.trim().toLowerCase();
      if (q) {
        filtered = filtered.filter(
          (u) => u.username.toLowerCase().includes(q) || u.email.toLowerCase().includes(q),
        );
      }
      if (params.role) filtered = filtered.filter((u) => u.role === params.role);
      if (params.status) filtered = filtered.filter((u) => u.status === params.status);
      if (params.sortOrder === 'ascend') {
        filtered = [...filtered].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
      } else if (params.sortOrder === 'descend') {
        filtered = [...filtered].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      }

      const start = (page - 1) * pageSize;
      return {
        items: filtered.slice(start, start + pageSize),
        total: filtered.length,
        page,
        pageSize,
      };
    },
    create(input) {
      const username = input.username.trim();
      const error = validateSave(username);
      if (error !== null) return { code: 'VALIDATION_FAILED', message: error, data: null };
      const now = new Date();
      const pad = (n: number): string => String(n).padStart(2, '0');
      const created: User = {
        id: `u-${String(nextId).padStart(2, '0')}`,
        username,
        email: input.email.trim(),
        role: input.role,
        status: input.status,
        note: input.note ?? '',
        createdAt: `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}`,
      };
      nextId += 1;
      items = [...items, created];
      return created;
    },
    update(id, patch) {
      const index = items.findIndex((u) => u.id === id);
      if (index < 0) return undefined;
      if (patch.username !== undefined) {
        // 更新路径同样走保存校验（迁移前演示规则对新增/编辑一视同仁）
        const error = validateSave(patch.username.trim(), id);
        if (error !== null) throw new SaveRejected(error);
      }
      const merged: User = {
        ...items[index],
        ...(patch.username !== undefined ? { username: patch.username.trim() } : {}),
        ...(patch.email !== undefined ? { email: patch.email.trim() } : {}),
        ...(patch.role !== undefined ? { role: patch.role } : {}),
        ...(patch.status !== undefined ? { status: patch.status } : {}),
        ...(patch.note !== undefined ? { note: patch.note } : {}),
      };
      items = items.map((u, i) => (i === index ? merged : u));
      return merged;
    },
    remove(id) {
      const next = items.filter((u) => u.id !== id);
      const removed = next.length !== items.length;
      items = next;
      return removed;
    },
  };
}

/** 更新路径的保存拒绝（400，与 create 分支共用信封）。 */
class SaveRejected extends Error {}

/** 组装用户 handlers（工厂：每次调用独立 store）。 */
export function createUsersHandler() {
  const store = createUserStore();

  const notFound = () =>
    HttpResponse.json<ApiEnvelope<User | null>>(
      { code: 'NOT_FOUND', message: 'user not found', data: null },
      { status: 404 },
    );

  return [
    // 列表：q / role / status / sortOrder / page / pageSize
    http.get(`*${USERS_PATH}`, ({ request }) => {
      const url = new URL(request.url);
      const params: UserListParams = {};
      const q = url.searchParams.get('q');
      if (q) params.q = q;
      const role = readEnum<UserRole>(ROLE_VALUES, url.searchParams.get('role'));
      if (role) params.role = role;
      const status = readEnum<UserStatus>(STATUS_VALUES, url.searchParams.get('status'));
      if (status) params.status = status;
      const sortOrder = url.searchParams.get('sortOrder');
      if (sortOrder === 'ascend' || sortOrder === 'descend') params.sortOrder = sortOrder;
      const page = url.searchParams.get('page');
      if (page !== null) params.page = readPositiveInt(page, DEFAULT_PAGE);
      const pageSize = url.searchParams.get('pageSize');
      if (pageSize !== null) params.pageSize = readPositiveInt(pageSize, DEFAULT_PAGE_SIZE);

      return HttpResponse.json<ApiEnvelope<UserListResult>>({
        code: 'OK',
        data: store.list(params),
      });
    }),

    // 新增（fail 前缀 / 重复用户名 → 400）
    http.post(`*${USERS_PATH}`, async ({ request }) => {
      const body = (await request.json()) as UserCreateInput;
      const result = store.create(body);
      if ('code' in result) return badRequest(result.message ?? '校验未通过');
      return HttpResponse.json<ApiEnvelope<User>>({ code: 'OK', data: result });
    }),

    // 更新（部分字段；保存拒绝 → 400）
    http.put(`*${USERS_PATH}/:id`, async ({ params, request }) => {
      const id = String(params.id);
      const body = (await request.json()) as UserUpdateInput;
      let updated: User | undefined;
      try {
        updated = store.update(id, body);
      } catch (error) {
        if (error instanceof SaveRejected) return badRequest(error.message);
        throw error;
      }
      if (!updated) return notFound();
      return HttpResponse.json<ApiEnvelope<User | null>>({ code: 'OK', data: updated });
    }),

    // 删除
    http.delete(`*${USERS_PATH}/:id`, ({ params }) => {
      const removed = store.remove(String(params.id));
      if (!removed) return notFound();
      return HttpResponse.json<ApiEnvelope<User | null>>({ code: 'OK', data: null });
    }),
  ];
}
