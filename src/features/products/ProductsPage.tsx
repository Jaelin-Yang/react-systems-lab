import { useCallback, useEffect, useMemo, useState } from 'react';
import DetailDrawer from '@/components/DetailDrawer/DetailDrawer';
import type { DetailItem } from '@/components/DetailDrawer/DetailDrawer';
import StatusTag from '@/components/StatusTag/StatusTag';
import ProductsView from './ProductsView';
import ProductThumb from './ProductThumb';
import {
  CATEGORY_LABELS,
  DEMO_PRODUCTS,
  DEMO_STATES,
  STATUS_LABELS,
  productImageSrc,
} from './placeholderData';
import type { DemoProduct, DisplayMode, ProductCategory, ProductStatus } from './placeholderData';
import { productStatusTone } from './productColumns';

/** 首屏骨架时长（演示首拉；spec §5.3：>300ms 才上 Loading）。 */
const INITIAL_LOAD_MS = 400;
/** 搜索防抖（输入停顿 300ms 后自动生效）。 */
const SEARCH_DEBOUNCE_MS = 300;
const PAGE_SIZE = 10;

/**
 * 商品管理页面容器（UI-06）：首屏骨架 → 就绪；搜索防抖 + 分类/状态筛选 +
 * 分页 / 虚拟列表双模式；详情抽屉只读（页面无 CUD，wireframe §3）；
 * 数据为页面级演示数据 placeholderData.ts（非 mock 文件，AC-6）。
 */
function ProductsPage() {
  const [status, setStatus] = useState<'loading' | 'ready'>('loading');
  const [announcement, setAnnouncement] = useState('');
  const [listError, setListError] = useState<string | null>(
    DEMO_STATES.list === 'error' ? 'GET /api/products → 500（演示错误）' : null,
  );

  const [keywordInput, setKeywordInput] = useState('');
  const [keyword, setKeyword] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<ProductCategory | undefined>(undefined);
  const [statusFilter, setStatusFilter] = useState<ProductStatus | undefined>(undefined);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(PAGE_SIZE);
  const [mode, setMode] = useState<DisplayMode>('normal');
  const [drawerProduct, setDrawerProduct] = useState<DemoProduct | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => setStatus('ready'), INITIAL_LOAD_MS);
    return () => clearTimeout(timer);
  }, []);

  // 防抖生效时同步回第 1 页（setPage 在 setTimeout 回调内，非 effect 同步 setState）。
  useEffect(() => {
    const timer = setTimeout(() => {
      setKeyword(keywordInput);
      setPage(1);
    }, SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [keywordInput]);

  const filtered = useMemo(() => {
    const needle = keyword.trim().toLowerCase();
    return DEMO_PRODUCTS.filter((product) => {
      const matchesKeyword =
        needle === '' ||
        product.name.toLowerCase().includes(needle) ||
        product.sku.toLowerCase().includes(needle);
      const matchesCategory = categoryFilter === undefined || product.category === categoryFilter;
      const matchesStatus = statusFilter === undefined || product.status === statusFilter;
      return matchesKeyword && matchesCategory && matchesStatus;
    });
  }, [keyword, categoryFilter, statusFilter]);

  const total = filtered.length;
  const effectivePage = Math.min(page, Math.max(1, Math.ceil(total / pageSize)));
  const hasFilters =
    keyword.trim() !== '' || categoryFilter !== undefined || statusFilter !== undefined;
  // 普通模式给当前页；虚拟模式给筛选后全量（虚拟列表自己窗口化，不分页）。
  const products = useMemo(
    () =>
      mode === 'virtual'
        ? filtered
        : filtered.slice((effectivePage - 1) * pageSize, effectivePage * pageSize),
    [filtered, mode, effectivePage, pageSize],
  );

  const handleSearch = useCallback(() => {
    setKeyword(keywordInput);
    setPage(1);
  }, [keywordInput]);

  const handleCategoryFilterChange = useCallback((value: ProductCategory | undefined) => {
    setCategoryFilter(value);
    setPage(1);
  }, []);

  const handleStatusFilterChange = useCallback((value: ProductStatus | undefined) => {
    setStatusFilter(value);
    setPage(1);
  }, []);

  const handleReset = useCallback(() => {
    setKeywordInput('');
    setKeyword('');
    setCategoryFilter(undefined);
    setStatusFilter(undefined);
    setPage(1);
  }, []);

  const handlePageChange = useCallback(
    (nextPage: number, nextSize: number) => {
      setPage(nextPage);
      if (nextSize !== pageSize) {
        setPageSize(nextSize);
        setPage(1);
      }
    },
    [pageSize],
  );

  // 模式切换只动展示模式与播报，不碰任何筛选条件（对比区回归可重复）。
  const handleModeChange = useCallback((next: DisplayMode) => {
    setMode(next);
    setAnnouncement(next === 'virtual' ? '已切换到虚拟列表模式' : '已切换到普通列表模式');
  }, []);

  const handleRetryList = useCallback(() => {
    setListError(null);
    setAnnouncement('商品列表已重新加载');
  }, []);

  const drawerItems: DetailItem[] = drawerProduct
    ? [
        {
          label: '商品图',
          value: (
            <ProductThumb
              src={productImageSrc(drawerProduct)}
              alt={drawerProduct.name}
              size={160}
            />
          ),
        },
        { label: '商品名称', value: drawerProduct.name },
        { label: '商品编号', value: drawerProduct.sku },
        { label: '分类', value: CATEGORY_LABELS[drawerProduct.category] },
        { label: '价格', value: `¥${drawerProduct.price.toFixed(2)}` },
        { label: '库存', value: String(drawerProduct.stock) },
        {
          label: '状态',
          value: (
            <StatusTag tone={productStatusTone(drawerProduct.status)}>
              {STATUS_LABELS[drawerProduct.status]}
            </StatusTag>
          ),
        },
        { label: '描述', value: drawerProduct.description },
      ]
    : [];

  return (
    <>
      <ProductsView
        status={status}
        announcement={announcement}
        listError={listError}
        keyword={keywordInput}
        onKeywordChange={setKeywordInput}
        categoryFilter={categoryFilter}
        onCategoryFilterChange={handleCategoryFilterChange}
        statusFilter={statusFilter}
        onStatusFilterChange={handleStatusFilterChange}
        onSearch={handleSearch}
        onReset={handleReset}
        total={total}
        products={products}
        page={effectivePage}
        pageSize={pageSize}
        onPageChange={handlePageChange}
        mode={mode}
        onModeChange={handleModeChange}
        hasFilters={hasFilters}
        onClearFilters={handleReset}
        onDetail={setDrawerProduct}
        onRetryList={handleRetryList}
      />

      <DetailDrawer
        open={drawerProduct !== null}
        title={drawerProduct?.name ?? ''}
        status={
          drawerProduct ? (
            <StatusTag tone={productStatusTone(drawerProduct.status)}>
              {STATUS_LABELS[drawerProduct.status]}
            </StatusTag>
          ) : undefined
        }
        items={drawerItems}
        onClose={() => setDrawerProduct(null)}
      />
    </>
  );
}

export default ProductsPage;
