/**
 * 商品域 service（T10）：类型 + 请求函数，统一走 client.ts 单一入口。
 *  - 页面/组件不直接发请求，也不 import Mock —— 数据一律经 HTTP（MSW 或真实后端）；
 *  - 本层不写 UI 逻辑、不碰缓存 —— 缓存编排在 features/products/hooks/queries.ts。
 *  - 枚举值与 features/products/productLabels.ts 展示层文案一一对应；
 *    行数据由 MSW Mock 层确定性生成（mocks/data/products.ts），以本文件为接口契约。
 */
import { del, get, post, put } from './client';
import type { ApiRequestConfig } from './types';

export type ProductCategory = 'digital' | 'home' | 'apparel' | 'food' | 'sports' | 'books';

export type ProductStatus = 'on_sale' | 'off_shelf';

/** 商品（接口返回结构；字段与 T17 列表接口约定对齐）。 */
export interface Product {
  id: string;
  sku: string;
  name: string;
  category: ProductCategory;
  /** 价格（元，两位小数）。 */
  price: number;
  stock: number;
  status: ProductStatus;
  description: string;
}

/** 列表查询参数：搜索 / 分页 / 筛选 —— 整体进 Query Key（AC-5）。 */
export interface ProductListParams {
  /** 搜索关键词（匹配 name / sku / description）。 */
  q?: string;
  /** 页码（1 起）。 */
  page?: number;
  /** 每页条数。 */
  pageSize?: number;
  category?: ProductCategory;
  status?: ProductStatus;
}

/** 列表分页结果。 */
export interface ProductListResult {
  items: Product[];
  /** 筛选后总数（分页展示用）。 */
  total: number;
  page: number;
  pageSize: number;
}

/** 新增入参（id 由服务端生成；description 可省略）。 */
export interface ProductCreateInput {
  sku: string;
  name: string;
  category: ProductCategory;
  price: number;
  stock: number;
  status: ProductStatus;
  description?: string;
}

/** 更新入参：字段级部分更新。 */
export type ProductUpdateInput = Partial<ProductCreateInput>;

const PRODUCTS_PATH = '/api/products';

/** 列表：搜索 / 分页 / 筛选经 query string 下发。 */
export function getProducts(
  params: ProductListParams = {},
  config?: ApiRequestConfig,
): Promise<ProductListResult> {
  return get<ProductListResult>(PRODUCTS_PATH, { ...config, params });
}

/** 详情：未命中由服务端返回 404 → ApiError(kind='http')。 */
export function getProduct(id: string, config?: ApiRequestConfig): Promise<Product> {
  return get<Product>(`${PRODUCTS_PATH}/${id}`, config);
}

export function createProduct(
  input: ProductCreateInput,
  config?: ApiRequestConfig,
): Promise<Product> {
  return post<Product>(PRODUCTS_PATH, { ...config, data: input });
}

export function updateProduct(
  id: string,
  patch: ProductUpdateInput,
  config?: ApiRequestConfig,
): Promise<Product> {
  return put<Product>(`${PRODUCTS_PATH}/${id}`, { ...config, data: patch });
}

/** 删除：成功返回空 data；未命中 404。 */
export function deleteProduct(id: string, config?: ApiRequestConfig): Promise<void> {
  return del<void>(`${PRODUCTS_PATH}/${id}`, config);
}
