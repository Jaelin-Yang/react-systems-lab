import { useCallback, useEffect, useMemo, useState } from 'react';
import DetailDrawer from '@/components/DetailDrawer/DetailDrawer';
import type { DetailItem } from '@/components/DetailDrawer/DetailDrawer';
import StatusTag from '@/components/StatusTag/StatusTag';
import type { Product, ProductCategory, ProductListParams, ProductStatus } from '@/api/products';
import ProductsView from './ProductsView';
import ProductThumb from './ProductThumb';
import { CATEGORY_LABELS, STATUS_LABELS, productImageSrc } from './productLabels';
import type { DisplayMode } from './productLabels';
import { productStatusTone } from './productColumns';
import { useProductsQuery } from './hooks/queries';

/** 搜索防抖（输入停顿 300ms 后自动生效）。 */
const SEARCH_DEBOUNCE_MS = 300;
const PAGE_SIZE = 10;
/**
 * 虚拟模式全量拉取 pageSize（裁定 3）：page=1 + 大 pageSize 一次取全量，
 * ≥ 生成总量 5,284（MSW MAX_PAGE_SIZE=10_000 同步夹取）；与普通模式 pageSize=10
 * 自然分 Query Key、互不串缓存。
 */
const VIRTUAL_PAGE_SIZE = 10_000;

/**
 * 商品管理页面容器（UI-06 / T19）：列表数据链 = service → MSW HTTP → Query
 * （AC-4：参数整体进 Key，虚拟/普通因 pageSize 不同分键）；搜索防抖 +
 * 分类/状态筛选 + 分页 / 虚拟列表双模式；详情抽屉只读（页面无 CUD，
 * wireframe §3）—— 交互与迁移前一致，仅数据来源换为 HTTP。
 */
function ProductsPage() {
  const [announcement, setAnnouncement] = useState('');
  const [keywordInput, setKeywordInput] = useState('');
  const [keyword, setKeyword] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<ProductCategory | undefined>(undefined);
  const [statusFilter, setStatusFilter] = useState<ProductStatus | undefined>(undefined);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(PAGE_SIZE);
  const [mode, setMode] = useState<DisplayMode>('normal');
  const [drawerProduct, setDrawerProduct] = useState<Product | null>(null);

  // 防抖生效时同步回第 1 页（setPage 在 setTimeout 回调内，非 effect 同步 setState）。
  // 等值守卫（BETE-28 QA Bug① 同型）：挂载/StrictMode 重挂载的首跑 keyword 未变化，
  // 不得重置页码 —— 否则首载 300ms 窗口内的分页点击会被遗留定时器踩回第 1 页。
  useEffect(() => {
    const timer = setTimeout(() => {
      if (keyword !== keywordInput) {
        setKeyword(keywordInput);
        setPage(1);
      }
    }, SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [keywordInput, keyword]);

  // 列表参数整体进 Query Key：任一参数变化 = 新缓存条目，互不串写（AC-4）。
  // 虚拟模式 page 恒为 1 + 大 pageSize 一次取全；普通模式按页翻（裁定 3）。
  const listParams = useMemo<ProductListParams>(() => {
    const filters = {
      q: keyword.trim() !== '' ? keyword.trim() : undefined,
      category: categoryFilter,
      status: statusFilter,
    };
    return mode === 'virtual'
      ? { ...filters, page: 1, pageSize: VIRTUAL_PAGE_SIZE }
      : { ...filters, page, pageSize };
  }, [keyword, categoryFilter, statusFilter, mode, page, pageSize]);

  const listQuery = useProductsQuery(listParams);
  const { refetch: refetchList } = listQuery;

  // 普通模式：Query 已按 page/pageSize 返回当前页；虚拟模式：返回筛选后全量。
  const products = listQuery.data?.items ?? [];
  const total = listQuery.data?.total ?? 0;
  const status = listQuery.isPending ? 'loading' : 'ready';
  const listError = listQuery.isError ? `GET /api/products → ${listQuery.error.message}` : null;

  const effectivePage = Math.min(page, Math.max(1, Math.ceil(total / pageSize)));
  const hasFilters =
    keyword.trim() !== '' || categoryFilter !== undefined || statusFilter !== undefined;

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
    void refetchList();
    setAnnouncement('商品列表已重新加载');
  }, [refetchList]);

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
