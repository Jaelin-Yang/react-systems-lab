/**
 * 商品域 Query hooks（T10 / AC-4）：列表与详情走 useQuery，增删改走 useMutation。
 * 职责边界（裁定 1：本任务只交付 hooks，页面接线留 T17–T20）：
 *  - 请求 → service（api/products.ts）；缓存策略 → QueryClient 默认（api/queryClient.ts）；
 *  - 本文件只做「缓存与失效」编排，不写任何 UI / 页面状态；
 *  - queryFn 一律透传 react-query 下发的 signal（T09 取消衔接：卸载/换 Key 时在途请求中止）。
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { productKeys } from '@/api/queryKeys';
import {
  createProduct,
  deleteProduct,
  getProduct,
  getProducts,
  updateProduct,
  type ProductCreateInput,
  type ProductListParams,
  type ProductUpdateInput,
} from '@/api/products';

/**
 * 列表查询：搜索/分页/筛选参数整体进 Key（AC-5 不串缓存）。
 * placeholderData（BETE-29 AC-3）：同 pageSize 的翻页/筛选换 Key 时保留上一结果顶位，
 * 过渡期 isPending=false → 不闪全页骨架（L2 §5.3）；首屏仍走骨架。
 * 跨形态换数据（普通 pageSize=10 ↔ 虚拟 10_000，模式切换）返回 undefined 回退骨架 ——
 * 10 行占位顶位会让虚拟列表挂载时 scrollTop 被夹取、全量到位后不恢复（QA S2）。
 */
export function useProductsQuery(params: ProductListParams) {
  return useQuery({
    queryKey: productKeys.list(params),
    queryFn: ({ signal }) => getProducts(params, { signal }),
    placeholderData: (previousData, previousQuery) => {
      const previousParams = previousQuery?.queryKey[2];
      if (previousParams === undefined || previousParams.pageSize !== params.pageSize) {
        return undefined;
      }
      return previousData;
    },
  });
}

/** 详情查询：id 为空不发请求（enabled 守卫）。 */
export function useProductQuery(id: string) {
  return useQuery({
    queryKey: productKeys.detail(id),
    queryFn: ({ signal }) => getProduct(id, { signal }),
    enabled: id.length > 0,
  });
}

/** 新增：详情缓存写入变更返回值（即时一致）+ 精准失效所有列表变体。 */
export function useCreateProduct() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: ProductCreateInput) => createProduct(input),
    onSuccess: (created) => {
      queryClient.setQueryData(productKeys.detail(created.id), created);
      void queryClient.invalidateQueries({ queryKey: productKeys.lists() });
    },
  });
}

/** 更新：详情以变更返回值即时一致 + 列表失效重拉（列表行字段可能变化）。 */
export function useUpdateProduct() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: ProductUpdateInput }) =>
      updateProduct(id, patch),
    onSuccess: (updated) => {
      queryClient.setQueryData(productKeys.detail(updated.id), updated);
      void queryClient.invalidateQueries({ queryKey: productKeys.lists() });
    },
  });
}

/** 删除：详情缓存直接移除（不留可读脏数据）+ 列表失效重拉。 */
export function useDeleteProduct() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deleteProduct(id),
    onSuccess: (_data, id) => {
      queryClient.removeQueries({ queryKey: productKeys.detail(id) });
      void queryClient.invalidateQueries({ queryKey: productKeys.lists() });
    },
  });
}
