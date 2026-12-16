/**
 * 商品 Mock 种子数据（T10 / T19 AC-4）：确定性规则生成、无随机源、可复现。
 *  - 24 条精选锚点（既有关键词/价格断言锚点，顺序不变）+ 5,260 条按 index
 *    派生的确定性生成行 = 5,284 条（≥5,000 大数据规模，虚拟列表演示点）；
 *  - 每个 handler 工厂调用 createProductSeed() 取全新副本 ——
 *    browser worker 与 node 测试 server 的内存 store 互相隔离；
 *  - 数据经 MSW HTTP 端点提供，页面**不得**直接 import 本文件（AC-9）；
 *    测试可 import 本文件作断言锚点。
 */
import type { Product, ProductCategory, ProductStatus } from '../../api/products';

interface SeedRow {
  sku: string;
  name: string;
  category: ProductCategory;
  price: number;
  stock: number;
  status: ProductStatus;
}

/** 24 条种子：6 分类 × 4 条，含在售/下架两态与可搜索关键词（耳机、咖啡等）。 */
const SEED_ROWS: readonly SeedRow[] = [
  // digital
  {
    sku: 'SKU-1001',
    name: '无线耳机 A01',
    category: 'digital',
    price: 199,
    stock: 120,
    status: 'on_sale',
  },
  {
    sku: 'SKU-1002',
    name: '蓝牙音箱 B02',
    category: 'digital',
    price: 129,
    stock: 80,
    status: 'on_sale',
  },
  {
    sku: 'SKU-1003',
    name: '机械键盘 K03',
    category: 'digital',
    price: 349,
    stock: 45,
    status: 'on_sale',
  },
  {
    sku: 'SKU-1004',
    name: '移动电源 P04',
    category: 'digital',
    price: 89,
    stock: 0,
    status: 'off_shelf',
  },
  // home
  {
    sku: 'SKU-2001',
    name: '陶瓷马克杯 M1',
    category: 'home',
    price: 39,
    stock: 200,
    status: 'on_sale',
  },
  {
    sku: 'SKU-2002',
    name: '香薰加湿器 H2',
    category: 'home',
    price: 159,
    stock: 60,
    status: 'on_sale',
  },
  {
    sku: 'SKU-2003',
    name: '收纳箱 S3',
    category: 'home',
    price: 59,
    stock: 150,
    status: 'on_sale',
  },
  {
    sku: 'SKU-2004',
    name: '乳胶枕 L4',
    category: 'home',
    price: 129,
    stock: 70,
    status: 'off_shelf',
  },
  // apparel
  {
    sku: 'SKU-3001',
    name: '纯棉T恤 T1',
    category: 'apparel',
    price: 69,
    stock: 300,
    status: 'on_sale',
  },
  {
    sku: 'SKU-3002',
    name: '防风外套 J2',
    category: 'apparel',
    price: 299,
    stock: 40,
    status: 'on_sale',
  },
  {
    sku: 'SKU-3003',
    name: '运动长裤 P3',
    category: 'apparel',
    price: 159,
    stock: 90,
    status: 'on_sale',
  },
  {
    sku: 'SKU-3004',
    name: '棒球帽 C4',
    category: 'apparel',
    price: 49,
    stock: 0,
    status: 'off_shelf',
  },
  // food
  {
    sku: 'SKU-4001',
    name: '手冲咖啡豆 F1',
    category: 'food',
    price: 88,
    stock: 100,
    status: 'on_sale',
  },
  {
    sku: 'SKU-4002',
    name: '海盐苏打饼 F2',
    category: 'food',
    price: 25,
    stock: 260,
    status: 'on_sale',
  },
  {
    sku: 'SKU-4003',
    name: '蜂蜜柚子茶 F3',
    category: 'food',
    price: 36,
    stock: 180,
    status: 'on_sale',
  },
  {
    sku: 'SKU-4004',
    name: '黑巧克力 F4',
    category: 'food',
    price: 42,
    stock: 120,
    status: 'off_shelf',
  },
  // sports
  {
    sku: 'SKU-5001',
    name: '瑜伽垫 Y1',
    category: 'sports',
    price: 99,
    stock: 140,
    status: 'on_sale',
  },
  {
    sku: 'SKU-5002',
    name: '跳绳 R2',
    category: 'sports',
    price: 29,
    stock: 320,
    status: 'on_sale',
  },
  {
    sku: 'SKU-5003',
    name: '哑铃套装 D3',
    category: 'sports',
    price: 219,
    stock: 55,
    status: 'on_sale',
  },
  {
    sku: 'SKU-5004',
    name: '骑行头盔 H4',
    category: 'sports',
    price: 179,
    stock: 35,
    status: 'off_shelf',
  },
  // books
  {
    sku: 'SKU-6001',
    name: 'React状态管理实战 B1',
    category: 'books',
    price: 79,
    stock: 90,
    status: 'on_sale',
  },
  {
    sku: 'SKU-6002',
    name: 'TypeScript进阶 B2',
    category: 'books',
    price: 89,
    stock: 75,
    status: 'on_sale',
  },
  {
    sku: 'SKU-6003',
    name: '前端工程化指南 B3',
    category: 'books',
    price: 69,
    stock: 110,
    status: 'on_sale',
  },
  {
    sku: 'SKU-6004',
    name: 'CSS揭秘 B4',
    category: 'books',
    price: 59,
    stock: 65,
    status: 'off_shelf',
  },
];

const CATEGORY_KEYS: readonly ProductCategory[] = [
  'digital',
  'home',
  'apparel',
  'food',
  'sports',
  'books',
];

/**
 * 各分类名称池（生成用，结构示意来自线框但数值不照抄参考图）。
 * digital 池**不含**「无线耳机」：关键词「耳机」只命中锚点 p_001，
 * 既有断言（q=耳机 → 1 条）保持精确。
 */
const NAME_POOL: Record<ProductCategory, readonly string[]> = {
  digital: ['蓝牙音箱', '机械键盘', '移动电源', '智能手表', '便携投影'],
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

/** 精选锚点 24 条 + 确定性生成 5,260 条 = 5,284 条（AC-4 ≥5,000）。 */
const ANCHOR_COUNT = SEED_ROWS.length;
const GENERATED_COUNT = 5260;
export const PRODUCT_COUNT = ANCHOR_COUNT + GENERATED_COUNT;

/**
 * 按 genIndex（0 起）派生一条确定性生成行 —— 纯公式、无随机源、可复现：
 *  - sku：SKU-00001…（5 位，与锚点 4 位不冲突）；
 *  - 分类：genIndex % 6 轮转（24 % 6 === 0，与全局 index 轮转同余）；
 *  - 名称：名称池 + 变体字母/序号；价格/库存/状态按公式取值；
 *  - 坏图：沿用演示规则（全局 index % 997 === 301），由全局位置确定性命中。
 */
function buildGeneratedRow(genIndex: number): Product {
  const globalIndex = ANCHOR_COUNT + genIndex;
  const category = CATEGORY_KEYS[genIndex % CATEGORY_KEYS.length];
  const within = Math.floor(genIndex / CATEGORY_KEYS.length);
  const pool = NAME_POOL[category];
  const base = pool[within % pool.length];
  const generation = Math.floor(within / pool.length);
  const letter = String.fromCharCode(65 + (generation % 26));
  const serial = String((generation % 100) + 1).padStart(2, '0');
  const sku = `SKU-${String(genIndex + 1).padStart(5, '0')}`;
  const price = Number((19 + ((genIndex * 37) % 19800) / 100).toFixed(2));
  const stock = (genIndex * 13 + 7) % 500;
  const status: ProductStatus = genIndex > 0 && (genIndex * 7) % 11 === 0 ? 'off_shelf' : 'on_sale';
  const name = `${base} ${letter}${serial}`;
  return {
    id: `p_${String(globalIndex + 1).padStart(3, '0')}`,
    sku,
    name,
    category,
    price,
    stock,
    status,
    description: `${name} · Mock 演示商品（经 MSW HTTP 提供）`,
  };
}

/** 生成一份全新种子副本（id 按序 p_001…p_5284，确定性、两次调用 deepEqual）。 */
export function createProductSeed(): Product[] {
  const anchors: Product[] = SEED_ROWS.map((row, index) => ({
    id: `p_${String(index + 1).padStart(3, '0')}`,
    sku: row.sku,
    name: row.name,
    category: row.category,
    price: row.price,
    stock: row.stock,
    status: row.status,
    description: `${row.name} · Mock 演示商品（经 MSW HTTP 提供）`,
  }));
  const generated: Product[] = [];
  for (let genIndex = 0; genIndex < GENERATED_COUNT; genIndex += 1) {
    generated.push(buildGeneratedRow(genIndex));
  }
  return [...anchors, ...generated];
}
