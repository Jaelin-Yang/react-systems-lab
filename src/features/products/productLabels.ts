/**
 * 商品页展示层标签/选项/图源（T19 从 placeholderData 拆出）。
 * 仅纯展示常量与派生函数，不含任何行数据 —— 行数据只经 MSW HTTP 进入
 * （AC-9：features 不 import mocks 数据文件）。
 */
import type { Product, ProductCategory, ProductStatus } from '@/api/products';

/** 展示模式：普通列表（分页）/ 虚拟列表（虚拟滚动对比区）。 */
export type DisplayMode = 'normal' | 'virtual';

/** 分类 → 中文文案。 */
export const CATEGORY_LABELS: Record<ProductCategory, string> = {
  digital: '数码',
  home: '家居',
  apparel: '服饰',
  food: '食品',
  sports: '运动',
  books: '图书',
};

/** 状态 → 中文文案（spec §2.2：文字必现，不以颜色单独传达）。 */
export const STATUS_LABELS: Record<ProductStatus, string> = {
  on_sale: '在售',
  off_shelf: '下架',
};

/** 分类下拉选项。 */
export const CATEGORY_OPTIONS: { value: ProductCategory; label: string }[] = (
  Object.keys(CATEGORY_LABELS) as ProductCategory[]
).map((value) => ({ value, label: CATEGORY_LABELS[value] }));

/** 状态下拉选项。 */
export const STATUS_OPTIONS: { value: ProductStatus; label: string }[] = (
  Object.keys(STATUS_LABELS) as ProductStatus[]
).map((value) => ({ value, label: STATUS_LABELS[value] }));

/**
 * 分类 → 演示图主色（spec §2.1 色板取值）。
 * 演示图为 data URI SVG（不发网络请求），色值属于演示数据内容而非 UI chrome。
 */
export const CATEGORY_COLORS: Record<ProductCategory, string> = {
  digital: '#2563eb',
  home: '#6b7280',
  apparel: '#3b82f6',
  food: '#9ca3af',
  sports: '#1d4ed8',
  books: '#374151',
};

/**
 * 演示图 src：坏图行走不存在路径（演示图片失败占位、行高不变），其余为
 * 分类色 data URI SVG（不发网络请求）。
 * 坏图行沿用演示规则（全局 index % 997 === 301）—— api Product 无
 * imageBroken 字段，由 id 序号确定性派生（p_302/p_1299/p_2296/p_3293/p_4290）。
 */
export function productImageSrc(product: Product): string {
  const n = Number.parseInt(product.id.replace(/\D+/g, ''), 10);
  const broken = Number.isFinite(n) && (n - 1) % 997 === 301;
  if (broken) {
    return `/demo-products/${product.id}.png`;
  }
  const color = CATEGORY_COLORS[product.category];
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="80" height="80">` +
    `<rect width="80" height="80" rx="6" fill="${color}"/>` +
    `<circle cx="40" cy="32" r="14" fill="#ffffff" fill-opacity="0.85"/>` +
    `<rect x="22" y="54" width="36" height="8" rx="4" fill="#ffffff" fill-opacity="0.7"/></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
