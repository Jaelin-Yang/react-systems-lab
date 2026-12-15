/**
 * 商品 Mock 种子数据（T10）：确定性规则生成、无随机源。
 *  - 每个 handler 工厂调用 createProductSeed() 取全新副本 ——
 *    browser worker 与 node 测试 server 的内存 store 互相隔离；
 *  - 数据经 MSW HTTP 端点提供，页面与测试**不得**直接 import 本文件（AC-9）。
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

/** 生成一份全新种子副本（id 按序 p_001…p_024，确定性）。 */
export function createProductSeed(): Product[] {
  return SEED_ROWS.map((row, index) => ({
    id: `p_${String(index + 1).padStart(3, '0')}`,
    sku: row.sku,
    name: row.name,
    category: row.category,
    price: row.price,
    stock: row.stock,
    status: row.status,
    description: `${row.name} · Mock 演示商品（经 MSW HTTP 提供）`,
  }));
}
