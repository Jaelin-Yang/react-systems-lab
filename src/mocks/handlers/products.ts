/**
 * 商品 MSW 端点（T10）：列表（搜索/分页/筛选）+ 详情 + CRUD。
 *  - 每次 createProductsHandler() 新建内存 store（种子副本）——
 *    browser worker 与 node 测试 server 各自隔离，互不污染；
 *  - 场景（success/delay/failure）不耦合本域：health 端点仍是场景演示载体，
 *    商品的失败/延迟样本由测试经 server.use() 局部覆盖；
 *  - 信封与 404 结构与 api/types.ts、api/parse.ts 约定一致。
 */
import { http, HttpResponse } from 'msw';
import type {
  Product,
  ProductCategory,
  ProductCreateInput,
  ProductListParams,
  ProductListResult,
  ProductStatus,
  ProductUpdateInput,
} from '../../api/products';
import type { ApiEnvelope } from '../../api/types';
import { createProductSeed } from '../data/products';

export const PRODUCTS_PATH = '/api/products';

const DEFAULT_PAGE = 1;
const DEFAULT_PAGE_SIZE = 10;
/**
 * 裁定 3（T19）：虚拟模式以 page=1 + 大 pageSize 一次拉全量（≥ 生成总量
 * 5,284），故上限同步上调到 10,000；普通模式分页语义不变（仍走 pageSize=10
 * 与常规翻页），仅超大 pageSize 请求被夹取到本上限。
 */
export const MAX_PAGE_SIZE = 10_000;

const CATEGORY_VALUES = new Set<string>(['digital', 'home', 'apparel', 'food', 'sports', 'books']);
const STATUS_VALUES = new Set<string>(['on_sale', 'off_shelf']);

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

interface ProductStore {
  list(params: ProductListParams): ProductListResult;
  find(id: string): Product | undefined;
  create(input: ProductCreateInput): Product;
  update(id: string, patch: ProductUpdateInput): Product | undefined;
  remove(id: string): boolean;
}

/** 内存 store：不可变更新（每次写回新数组），读写均在 handler 内同步完成。 */
function createProductStore(): ProductStore {
  let items = createProductSeed();
  let nextId = items.length + 1;

  return {
    list(params) {
      const page = params.page ?? DEFAULT_PAGE;
      const pageSize = Math.min(params.pageSize ?? DEFAULT_PAGE_SIZE, MAX_PAGE_SIZE);

      let filtered = items;
      const q = params.q?.trim().toLowerCase();
      if (q) {
        filtered = filtered.filter(
          (p) =>
            p.name.toLowerCase().includes(q) ||
            p.sku.toLowerCase().includes(q) ||
            p.description.toLowerCase().includes(q),
        );
      }
      if (params.category) filtered = filtered.filter((p) => p.category === params.category);
      if (params.status) filtered = filtered.filter((p) => p.status === params.status);

      const start = (page - 1) * pageSize;
      return {
        items: filtered.slice(start, start + pageSize),
        total: filtered.length,
        page,
        pageSize,
      };
    },
    find(id) {
      return items.find((p) => p.id === id);
    },
    create(input) {
      const created: Product = {
        id: `p_${String(nextId).padStart(3, '0')}`,
        sku: input.sku,
        name: input.name,
        category: input.category,
        price: input.price,
        stock: input.stock,
        status: input.status,
        description: input.description ?? '',
      };
      nextId += 1;
      items = [...items, created];
      return created;
    },
    update(id, patch) {
      const index = items.findIndex((p) => p.id === id);
      if (index < 0) return undefined;
      const merged: Product = { ...items[index], ...patch };
      items = items.map((p, i) => (i === index ? merged : p));
      return merged;
    },
    remove(id) {
      const next = items.filter((p) => p.id !== id);
      const removed = next.length !== items.length;
      items = next;
      return removed;
    },
  };
}

/** 组装商品 handlers（工厂：每次调用独立 store）。 */
export function createProductsHandler() {
  const store = createProductStore();

  // 详情 / 更新 / 删除的信封统一为 ApiEnvelope<Product | null>：
  // 命中 data=Product、未命中 data=null —— 同一泛型让 MSW resolver 的
  // ResponseBodyType 推断无歧义（分支类型不一致会推成联合后校验失败）。
  const notFound = () =>
    HttpResponse.json<ApiEnvelope<Product | null>>(
      { code: 'NOT_FOUND', message: 'product not found', data: null },
      { status: 404 },
    );

  return [
    // 列表：q / page / pageSize / category / status
    http.get(`*${PRODUCTS_PATH}`, ({ request }) => {
      const url = new URL(request.url);
      const params: ProductListParams = {};
      const q = url.searchParams.get('q');
      if (q) params.q = q;
      const category = readEnum<ProductCategory>(CATEGORY_VALUES, url.searchParams.get('category'));
      if (category) params.category = category;
      const status = readEnum<ProductStatus>(STATUS_VALUES, url.searchParams.get('status'));
      if (status) params.status = status;
      const page = url.searchParams.get('page');
      if (page !== null) params.page = readPositiveInt(page, DEFAULT_PAGE);
      const pageSize = url.searchParams.get('pageSize');
      if (pageSize !== null) params.pageSize = readPositiveInt(pageSize, DEFAULT_PAGE_SIZE);

      return HttpResponse.json<ApiEnvelope<ProductListResult>>({
        code: 'OK',
        data: store.list(params),
      });
    }),

    // 详情
    http.get(`*${PRODUCTS_PATH}/:id`, ({ params }) => {
      const product = store.find(String(params.id));
      if (!product) return notFound();
      return HttpResponse.json<ApiEnvelope<Product | null>>({ code: 'OK', data: product });
    }),

    // 新增
    http.post(`*${PRODUCTS_PATH}`, async ({ request }) => {
      const body = (await request.json()) as ProductCreateInput;
      return HttpResponse.json<ApiEnvelope<Product>>({ code: 'OK', data: store.create(body) });
    }),

    // 更新（部分字段）
    http.put(`*${PRODUCTS_PATH}/:id`, async ({ params, request }) => {
      const id = String(params.id);
      const body = (await request.json()) as ProductUpdateInput;
      const updated = store.update(id, body);
      if (!updated) return notFound();
      return HttpResponse.json<ApiEnvelope<Product | null>>({ code: 'OK', data: updated });
    }),

    // 删除
    http.delete(`*${PRODUCTS_PATH}/:id`, ({ params }) => {
      const removed = store.remove(String(params.id));
      if (!removed) return notFound();
      return HttpResponse.json<ApiEnvelope<Product | null>>({ code: 'OK', data: null });
    }),
  ];
}
