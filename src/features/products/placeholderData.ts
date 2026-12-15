/**
 * 商品管理页面级演示数据（UI-06）。
 *
 * 页面级演示数据（AC-6），非接口返回、非 MSW Mock 文件、不走 service 层；
 * 页面不得 import 任何 mock 数据文件。T17–T20 数据接入时整体替换。
 * 共 5,284 行（5,000+ 规模，虚拟列表性能演示点），由确定性规则生成、无随机源。
 */

/** 商品状态枚举（演示；计划未含商品 CRUD，仅在售/下架两态）。 */
export type ProductStatus = 'on_sale' | 'off_shelf';

/** 商品分类枚举（演示）。 */
export type ProductCategory = 'digital' | 'home' | 'apparel' | 'food' | 'sports' | 'books';

/** 展示模式：普通列表（分页）/ 虚拟列表（虚拟滚动对比区）。 */
export type DisplayMode = 'normal' | 'virtual';

/** 商品记录（页面级演示结构，字段与 T17 列表接口约定对齐）。 */
export interface DemoProduct {
  id: string;
  /** 商品编号（搜索关键词之一）。 */
  sku: string;
  name: string;
  category: ProductCategory;
  /** 价格（元，两位小数）。 */
  price: number;
  stock: number;
  status: ProductStatus;
  description: string;
  /** 故意指向不存在路径的行（演示图片失败占位，行高不变）。 */
  imageBroken: boolean;
}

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

const CATEGORY_KEYS = Object.keys(CATEGORY_LABELS) as ProductCategory[];

/** 各分类名称池（生成用，结构示意来自线框但数值不照抄参考图）。 */
const NAME_POOL: Record<ProductCategory, string[]> = {
  digital: ['无线耳机', '蓝牙音箱', '机械键盘', '移动电源', '智能手表', '便携投影'],
  home: ['陶瓷马克杯', '香薰加湿器', '收纳箱', '乳胶枕', '折叠椅', '抱枕'],
  apparel: ['纯棉T恤', '防风外套', '运动长裤', '棒球帽', '帆布鞋', '针织围巾'],
  food: ['手冲咖啡豆', '海盐苏打饼', '蜂蜜柚子茶', '每日坚果', '黑巧克力', '桂花糕'],
  sports: ['瑜伽垫', '弹力带', '保温水壶', '跳绳', '护腕', '泡沫轴'],
  books: [
    '工程实践指南',
    '设计心理学',
    '数据结构笔记',
    '前端架构手记',
    '测试驱动开发',
    '性能优化手册',
  ],
};

/** 演示行数（wireframe「共 5,000+ 件」量级；计数由数据真实长度驱动）。 */
export const PRODUCT_COUNT = 5284;

/**
 * 生成 5,284 条确定性演示商品：
 * 分类轮转、名称池 + 变体编号、价格/库存按公式取值、约 1/11 为下架、
 * 每 997 行有一条故意坏图（演示失败占位不破版）。
 */
function buildDemoProducts(): DemoProduct[] {
  const products: DemoProduct[] = [];
  for (let i = 0; i < PRODUCT_COUNT; i += 1) {
    const category = CATEGORY_KEYS[i % CATEGORY_KEYS.length];
    const within = Math.floor(i / CATEGORY_KEYS.length);
    const pool = NAME_POOL[category];
    const base = pool[within % pool.length];
    const generation = Math.floor(within / pool.length);
    const letter = String.fromCharCode(65 + (generation % 26));
    const serial = String((generation % 100) + 1).padStart(2, '0');
    const sku = `SKU-${String(i + 1).padStart(5, '0')}`;
    const price = Number((19 + ((i * 37) % 19800) / 100).toFixed(2));
    const stock = (i * 13 + 7) % 500;
    const status: ProductStatus = i > 0 && (i * 7) % 11 === 0 ? 'off_shelf' : 'on_sale';
    const name = `${base} ${letter}${serial}`;
    products.push({
      id: `p-${String(i + 1).padStart(5, '0')}`,
      sku,
      name,
      category,
      price,
      stock,
      status,
      description: `${name} 属于「${CATEGORY_LABELS[category]}」类演示商品，编号 ${sku}；本条为页面级占位数据，用于列表与详情展示。`,
      imageBroken: i % 997 === 301,
    });
  }
  return products;
}

/** 5,284 条演示商品（页面级占位，非接口返回）。 */
export const DEMO_PRODUCTS: DemoProduct[] = buildDemoProducts();

/** 演示图 src：坏图行走不存在路径，其余为分类色 data URI SVG（不发网络请求）。 */
export function productImageSrc(product: DemoProduct): string {
  if (product.imageBroken) {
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

/** 列表加载分支（演示开关；T17 接入后由请求状态替换）。 */
export interface DemoStates {
  list: 'ready' | 'error';
}

export const DEMO_STATES: DemoStates = { list: 'ready' };
