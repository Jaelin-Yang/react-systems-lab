/**
 * BETE-23 / UI-06：商品管理页面（容器 + 双模式列表 + 详情抽屉）。
 *  - AC-3：列表图文对齐、模式切换、虚拟列表对比区（窗口化 + 高度策略）、窄屏列策略；
 *  - 状态分支：首屏骨架 / 列表错误 / 筛选空态 / 无数据空态；
 *  - 图片规则：懒加载 + 失败占位固定尺寸（行高不变）；
 *  - AC-6：页面级演示数据明确标记，features/products 不 import mock 文件。
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { URL } from 'node:url';
import { createElement } from 'react';
import { renderToString } from '../helpers/render.mjs';
import ProductsPage from '@/features/products/ProductsPage';
import ProductsView from '@/features/products/ProductsView';
import ProductsSkeleton from '@/features/products/ProductsSkeleton';
import VirtualProductList from '@/features/products/VirtualProductList';
import DetailDrawer from '@/components/DetailDrawer/DetailDrawer';
import ProductThumb from '@/features/products/ProductThumb';
import { buildProductColumns } from '@/features/products/productColumns';
import { DEMO_PRODUCTS, productImageSrc } from '@/features/products/placeholderData';

const SRC = new URL('../../src/features/products/', import.meta.url);

function readSource(file) {
  return readFileSync(new URL(file, SRC), 'utf8');
}

function countH1(html) {
  return (html.match(/<h1[\s>]/g) ?? []).length;
}

function count(html, pattern) {
  return (html.match(pattern) ?? []).length;
}

function noop() {}

const READY_PROPS = {
  status: 'ready',
  announcement: '',
  listError: null,
  keyword: '',
  onKeywordChange: noop,
  categoryFilter: undefined,
  onCategoryFilterChange: noop,
  statusFilter: undefined,
  onStatusFilterChange: noop,
  onSearch: noop,
  onReset: noop,
  total: 5284,
  products: DEMO_PRODUCTS.slice(0, 10),
  page: 1,
  pageSize: 10,
  onPageChange: noop,
  mode: 'normal',
  onModeChange: noop,
  hasFilters: false,
  onClearFilters: noop,
  onDetail: noop,
  onRetryList: noop,
};

function renderView(overrides = {}) {
  return renderToString(createElement(ProductsView, { ...READY_PROPS, ...overrides }));
}

test('AC-3: 就绪态唯一 h1 + 7 列表格 + 分页与条数计数', () => {
  const html = renderView();
  assert.equal(countH1(html), 1, '应有且仅有一个 h1');
  assert.match(html, /<h1[^>]*>商品管理<\/h1>/);
  assert.ok(html.includes('共 5,284 件'), '页头数据集计数缺失');
  for (const label of ['图片', '商品名称', '分类', '价格', '库存', '状态', '操作']) {
    assert.ok(html.includes(label), `列头 ${label} 缺失`);
  }
  assert.ok(html.includes('无线耳机 A01'), '首行商品缺失');
  assert.ok(html.includes('¥19.00'), '价格列缺失（tabular）');
  assert.ok(html.includes('在售'), '状态列缺失（文字必现）');
  assert.ok(html.includes('共 5284 条'), '条数计数缺失');
  assert.match(html, /ant-pagination/, '分页缺失');
  assert.match(html, /aria-live="polite"/, '变更播报应 aria-live');
  // 页面无商品 CRUD（wireframe §3：仅浏览与筛选）。
  assert.ok(!html.includes('新建商品'), '不应有新建商品入口');
  assert.ok(!html.includes('新增商品'), '不应有新增商品入口');
});

test('AC-3: 模式条 — Segmented 双模式 + 当前模式说明', () => {
  const normal = renderView({ mode: 'normal' });
  assert.ok(normal.includes('展示模式'), '模式条标签缺失');
  assert.ok(normal.includes('当前：普通（分页浏览）'), '普通模式说明缺失');
  assert.ok(normal.includes('普通列表') && normal.includes('虚拟列表'), '双模式选项缺失');
  assert.match(normal, /aria-label="展示模式"/, 'Segmented 缺少 aria-label');
  assert.match(normal, /ant-pagination/, '普通模式应有分页');

  const virtual = renderView({ mode: 'virtual', products: DEMO_PRODUCTS });
  assert.ok(virtual.includes('当前：虚拟（滚动流畅）'), '虚拟模式说明缺失');
  assert.ok(!virtual.includes('ant-pagination'), '虚拟模式不应有分页');
  assert.match(virtual, /aria-rowcount="5285"/, '虚拟列表 aria-rowcount 缺失');

  // 窄屏模式条换行（flex-wrap 常开，spec §4.3 / 线框「窄屏：模式条换行」）。
  const viewLess = readSource('ProductsView.module.less');
  assert.match(viewLess, /flex-wrap:\s*wrap/, '模式条应允许换行');
});

test('AC-3: 虚拟列表 — 窗口化渲染 + 滚动高度占位（防塌陷）', () => {
  const html = renderToString(
    createElement(VirtualProductList, {
      products: DEMO_PRODUCTS,
      isMobile: false,
      onDetail: noop,
    }),
  );
  assert.match(html, /aria-rowcount="5285"/, 'aria-rowcount 应为 总行数+1');
  assert.match(html, /height:295904px/, '占位画布应为 5284×56 = 295904px（滚动条比例真实）');
  const rowCount = count(html, /role="row"/g);
  assert.ok(rowCount >= 15 && rowCount <= 60, `窗口化应只渲染视口±缓冲行，实际 ${rowCount}`);
  assert.equal(count(html, /role="columnheader"/g), 7, '桌面表头应 7 列');
  assert.match(html, /aria-rowindex="2"/, '首数据行 aria-rowindex 应为 2');
});

test('AC-3: 移动端虚拟列表 — 4 列策略（图文合并，隐藏分类/库存）', () => {
  const html = renderToString(
    createElement(VirtualProductList, {
      products: DEMO_PRODUCTS.slice(0, 50),
      isMobile: true,
      onDetail: noop,
    }),
  );
  assert.equal(count(html, /role="columnheader"/g), 4, '移动表头应 4 列');
  assert.ok(html.includes('商品名称') && html.includes('价格'), '移动列头缺失');
  assert.ok(!html.includes('分类') && !html.includes('库存'), '移动不应出现分类/库存列');
  assert.match(html, /minmax\(140px, 1fr\)/, '移动网格模板缺失');
  assert.match(html, /min-width:472px/, '移动网格 minWidth 缺失');
});

test('AC-3: 高度策略源码级 — 视口高计算 + min-height 兜底 + 表头同轨', () => {
  // issue 风险项：虚拟列表对比区高度策略，任何断点不得塌陷、表头不错位（spec §4.3）。
  const less = readSource('VirtualProductList.module.less');
  assert.match(
    less,
    /height:\s*var\(--virtual-h,\s*calc\(100vh - 360px\)\)/,
    '应有 SSR/首帧回退高度',
  );
  assert.match(less, /min-height:\s*320px/, 'min-height 兜底缺失（防塌陷）');
  assert.match(less, /position:\s*sticky/, '表头应 sticky 吸顶');
  assert.match(less, /overflow:\s*auto/, '对比区应自身滚动');

  const source = readSource('VirtualProductList.tsx');
  assert.ok(source.includes('getBoundingClientRect'), '应按元素文档位置计算高度');
  assert.ok(source.includes('window.innerHeight'), '应按视口高计算');
  assert.ok(source.includes("setProperty('--virtual-h'"), '应写入 --virtual-h 变量');
  assert.ok(source.includes('Math.max(MIN_HEIGHT'), '应以 MIN_HEIGHT 兜底');
  assert.ok(source.includes('ResizeObserver'), '应监听容器尺寸变化');
  assert.match(source, /ROW_HEIGHT = 56/, '行高常量缺失');
  // 表头与行共用同一 gridStyle（模板+minWidth 同源 → 横向滚动同轨，防表头错位）。
  const shared = source.match(/style=\{gridStyle\}/g) ?? [];
  assert.ok(shared.length >= 2, '表头与行应共用同一 gridStyle');
});

test('AC-3: 图片规则 — 懒加载 + 失败占位固定尺寸', () => {
  const thumb = readSource('ProductThumb.tsx');
  assert.ok(thumb.includes('loading="lazy"'), '应懒加载');
  assert.ok(thumb.includes('onError'), '应有失败处理');
  assert.ok(thumb.includes('PictureOutlined'), '失败占位图标缺失');

  const thumbLess = readSource('ProductThumb.module.less');
  assert.match(thumbLess, /40px/, '行内缩略图应 40×40');
  assert.match(thumbLess, /160px/, '抽屉大图应 160×160');
  assert.match(thumbLess, /--gray-100/, '失败占位底色应为 gray-100');

  const html = renderView();
  assert.match(html, /loading="lazy"/, '渲染结果应带懒加载属性');
  assert.ok(
    DEMO_PRODUCTS.some((product) => product.imageBroken),
    '演示数据应含故意坏图行',
  );
  assert.ok(readSource('placeholderData.ts').includes('/demo-products/'), '坏图路径缺失');
  // 坏图行与正常行共用同尺寸组件 → 行高不变。
  const broken = DEMO_PRODUCTS.find((product) => product.imageBroken);
  assert.ok(productImageSrc(broken).startsWith('/demo-products/'), '坏图应走不存在路径');
});

test('AC-3: 窄屏列策略 — 桌面 7 列 vs 移动 4 列（图文合并）', () => {
  const desktop = buildProductColumns({ isMobile: false, actions: { onDetail: noop } });
  assert.deepEqual(
    desktop.map((column) => column.key),
    ['image', 'name', 'category', 'price', 'stock', 'status', 'actions'],
    '桌面应为 7 列',
  );
  const mobile = buildProductColumns({ isMobile: true, actions: { onDetail: noop } });
  assert.deepEqual(
    mobile.map((column) => column.key),
    ['product', 'price', 'status', 'actions'],
    '移动应保留 商品名称（图文合并）/价格/状态/操作 4 列',
  );

  const product = DEMO_PRODUCTS[0];
  const desktopHtml = renderToString(
    desktop.find((column) => column.key === 'actions').render(null, product, 0),
  );
  assert.ok(desktopHtml.includes('详情'), '详情入口缺失');
  assert.ok(
    !desktopHtml.includes('编辑') && !desktopHtml.includes('删除'),
    '操作仅详情（无 CRUD）',
  );
  assert.equal(
    desktop.find((column) => column.key === 'actions').fixed,
    'right',
    '桌面操作列右固定',
  );

  const mobileHtml = renderToString(
    mobile.find((column) => column.key === 'product').render(null, product, 0),
  );
  assert.ok(mobileHtml.includes('<img'), '合并单元应含图片');
  assert.ok(mobileHtml.includes('无线耳机 A01'), '合并单元应含名称');

  // 移动端详情按钮 ≥36×36 触控目标（spec §4.2）。
  const columnsLess = readSource('productColumns.module.less');
  assert.match(
    columnsLess,
    /@media \(max-width: 767px\)[\s\S]*?min-width:\s*36px/,
    '移动端操作按钮触控目标不足 36px',
  );
});

test('AC-3: 详情抽屉 — 商品字段成对 + 160 大图 + 只读', () => {
  const product = DEMO_PRODUCTS[0];
  const html = renderToString(
    createElement(DetailDrawer, {
      open: true,
      title: product.name,
      items: [
        {
          label: '商品图',
          value: createElement(ProductThumb, {
            src: productImageSrc(product),
            alt: product.name,
            size: 160,
          }),
        },
        { label: '商品名称', value: product.name },
        { label: '商品编号', value: product.sku },
        { label: '分类', value: '数码' },
        { label: '价格', value: `¥${product.price.toFixed(2)}` },
        { label: '库存', value: String(product.stock) },
        { label: '状态', value: '在售' },
        { label: '描述', value: product.description },
      ],
      onClose: noop,
    }),
  );
  for (const text of ['商品图', '商品名称', 'SKU-00001', '数码', '¥19.00', '在售', '描述']) {
    assert.ok(html.includes(text), `抽屉字段 ${text} 缺失`);
  }
  assert.ok(html.includes('关 闭') || html.includes('关闭'), '关闭按钮缺失');
  assert.ok(!html.includes('编 辑') && !html.includes('编辑'), '抽屉应只读（无编辑入口）');

  const pageSource = readSource('ProductsPage.tsx');
  assert.ok(pageSource.includes('商品图'), '容器应组装商品图字段');
  assert.ok(pageSource.includes('size={160}'), '抽屉大图应 160');
  assert.ok(!/\bonEdit\b/.test(pageSource), '页面不应接编辑回调（无商品 CRUD）');
});

test('AC-3: 空态与错误态', () => {
  const filteredEmpty = renderView({ products: [], total: 0, hasFilters: true });
  assert.ok(filteredEmpty.includes('无匹配商品'), '筛选空态标题缺失');
  assert.ok(filteredEmpty.includes('清除筛选'), '清除筛选入口缺失');
  assert.ok(!filteredEmpty.includes('暂无商品'), '有筛选时不应显示「暂无商品」');

  const blankEmpty = renderView({ products: [], total: 0, hasFilters: false });
  assert.ok(blankEmpty.includes('暂无商品'), '空态标题缺失');
  assert.ok(blankEmpty.includes('数据集中还没有任何商品'), '空态原因缺失');

  const virtualEmpty = renderView({ products: [], total: 0, hasFilters: true, mode: 'virtual' });
  assert.ok(virtualEmpty.includes('无匹配商品'), '虚拟模式空态应复用 EmptyState');

  const error = renderView({ listError: 'GET /api/products → 500（演示错误）' });
  assert.match(error, /role="alert"/, '错误态应有 role="alert"');
  assert.ok(error.includes('商品列表加载失败'), '错误标题缺失');
  assert.ok(error.includes('GET /api/products'), '错误详情缺失');
  assert.ok(error.includes('重 试') || error.includes('重试'), '重试按钮缺失');
});

test('AC-6: 页面级演示数据明确标记，features/products 不 import mock 文件', () => {
  const files = [
    'ProductsPage.tsx',
    'ProductsView.tsx',
    'ProductsSkeleton.tsx',
    'VirtualProductList.tsx',
    'ProductThumb.tsx',
    'productColumns.tsx',
    'placeholderData.ts',
  ];
  for (const file of files) {
    const source = readSource(file);
    const imports = source.match(/^import[\s\S]*?from\s+['"][^'"]+['"];?$/gm) ?? [];
    for (const statement of imports) {
      assert.ok(!/mock/i.test(statement), `${file} 不应 import mock：${statement}`);
    }
  }
  const data = readSource('placeholderData.ts');
  assert.match(data, /页面级演示数据/, '演示数据文件缺少页面级标记');
  assert.match(data, /非接口返回/, '演示数据文件缺少「非接口返回」标记');
});

test('AC-10 / 首屏骨架: ProductsPage SSR（唯一 h1 + role=status + 播报）', () => {
  const html = renderToString(createElement(ProductsPage));
  assert.equal(countH1(html), 1, '应有且仅有一个 h1');
  assert.match(html, /role="status"/, '加载态应有 role="status"');
  assert.ok(html.includes('商品列表加载中'), '骨架播报缺失');
  assert.match(html, /ant-skeleton/, '应渲染 antd Skeleton');
  for (const label of ['图片', '商品名称', '分类', '价格', '库存', '状态', '操作']) {
    assert.ok(html.includes(label), `桌面骨架表头 ${label} 缺失`);
  }
});

test('AC-3: 骨架降列 — 移动 4 列表头（隐藏分类/库存）', () => {
  const mobile = renderToString(createElement(ProductsSkeleton, { isMobile: true }));
  for (const label of ['商品名称', '价格', '状态', '操作']) {
    assert.ok(mobile.includes(label), `移动骨架表头 ${label} 缺失`);
  }
  for (const label of ['图片', '分类', '库存']) {
    assert.ok(!mobile.includes(label), `移动骨架不应出现 ${label}`);
  }
});

test('AC-3: 模式切换保留筛选条件（源码级）', () => {
  const source = readSource('ProductsPage.tsx');
  const match = source.match(/const handleModeChange[\s\S]*?\}, \[\]\);/);
  assert.ok(match, 'handleModeChange 定义缺失');
  const body = match[0];
  assert.ok(body.includes('setMode('), '应切换模式');
  assert.ok(
    !body.includes('setKeyword') &&
      !body.includes('setCategoryFilter') &&
      !body.includes('setStatusFilter') &&
      !body.includes('setPage'),
    '模式切换不应重置筛选/分页',
  );
});
