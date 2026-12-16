/**
 * 用户域 Query hooks（T18 / AC-3）：列表走 useQuery，增删改走 useMutation。
 * 职责边界：
 *  - 请求 → service（api/users.ts）；缓存策略 → QueryClient 默认（api/queryClient.ts）；
 *  - 本文件只做「缓存与失效」编排，不写任何 UI / 页面状态；
 *  - queryFn 一律透传 react-query 下发的 signal（卸载/换 Key 时在途请求中止）；
 *  - 增删改成功后前缀失效 userKeys.lists()（不同参数组合的列表缓存一并重拉）。
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { userKeys } from '@/api/queryKeys';
import {
  createUser,
  deleteUser,
  getUsers,
  updateUser,
  type UserCreateInput,
  type UserListParams,
  type UserUpdateInput,
} from '@/api/users';

/** 列表查询：搜索/筛选/排序/分页参数整体进 Key（AC-3 不串缓存）。 */
export function useUsersQuery(params: UserListParams) {
  return useQuery({
    queryKey: userKeys.list(params),
    queryFn: ({ signal }) => getUsers(params, { signal }),
  });
}

/** 新增：成功后前缀失效列表（全部参数组合重拉）。 */
export function useCreateUser() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: UserCreateInput) => createUser(input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: userKeys.lists() });
    },
  });
}

/** 更新：成功后前缀失效列表（行字段可能跨页变化）。 */
export function useUpdateUser() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: UserUpdateInput }) => updateUser(id, patch),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: userKeys.lists() });
    },
  });
}

/** 删除：成功后前缀失效列表（总数与行内容变化）。 */
export function useDeleteUser() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deleteUser(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: userKeys.lists() });
    },
  });
}
