import { useMemo } from 'react';
import { Button, Card, Input, Segmented, Select, Table } from 'antd';
import EmptyState from '@/components/EmptyState/EmptyState';
import ErrorState from '@/components/ErrorState/ErrorState';
import FilterToolbar from '@/components/FilterToolbar/FilterToolbar';
import PageHeader from '@/components/PageHeader/PageHeader';
import { QUERY_MOBILE, useMediaQuery } from '@/hooks/useMediaQuery';
import ProductsSkeleton from './ProductsSkeleton';
import VirtualProductList from './VirtualProductList';
import { buildProductColumns } from './productColumns';
import { CATEGORY_OPTIONS, STATUS_OPTIONS } from './productLabels';
import type { DisplayMode } from './productLabels';
import type { Product, ProductCategory, ProductStatus } from '@/api/products';
import styles from './ProductsView.module.less';

interface ProductsViewProps {
  status: 'loading' | 'ready';
  /** 列表/模式变更播报（aria-live="polite"，spec §6）。 */
  announcement: string;
  /** 列表接口失败（Query 错误态 → ErrorState，含重试）。 */
  listError: string | null;
  keyword: string;
  onKeywordChange: (value: string) => void;
  categoryFilter: ProductCategory | undefined;
  onCategoryFilterChange: (value: ProductCategory | undefined) => void;
  statusFilter: ProductStatus | undefined;
  onStatusFilterChange: (value: ProductStatus | undefined) => void;
  onSearch: () => void;
  onReset: () => void;
  /** 当前筛选命中总数（工具条「共 N 条」/ 分页 total）。 */
  total: number;
  /** 普通模式为当前页数据；虚拟模式为筛选后全量（单列表视图）。 */
  products: Product[];
  page: number;
  pageSize: number;
  onPageChange: (page: number, pageSize: number) => void;
  /** 展示模式：普通（分页）/ 虚拟（滚动对比区）。 */
  mode: DisplayMode;
  onModeChange: (mode: DisplayMode) => void;
  /** 是否带筛选条件（决定空态文案：无匹配 vs 暂无商品）。 */
  hasFilters: boolean;
  onClearFilters: () => void;
  onDetail: (product: Product) => void;
  onRetryList: () => void;
}

/**
 * 商品管理展示层（线框 UI-06）：PageHeader（无 CUD 按钮）→ 筛选工具条 →
 * 模式条（Segmented + 当前模式说明）→ 列表卡（骨架 / 错误 / 表格或虚拟列表）。
 * 两模式共用 buildProductColumns 同源列；状态分支均可被 SSR 测试直接渲染。
 */
function ProductsView({
  status,
  announcement,
  listError,
  keyword,
  onKeywordChange,
  categoryFilter,
  onCategoryFilterChange,
  statusFilter,
  onStatusFilterChange,
  onSearch,
  onReset,
  total,
  products,
  page,
  pageSize,
  onPageChange,
  mode,
  onModeChange,
  hasFilters,
  onClearFilters,
  onDetail,
  onRetryList,
}: ProductsViewProps) {
  const isMobile = useMediaQuery(QUERY_MOBILE);

  // 列构造按 isMobile/操作列引用缓存：避免每次渲染重建列数组导致 Table 重挂。
  const actions = useMemo(() => ({ onDetail }), [onDetail]);
  const columns = useMemo(() => buildProductColumns({ isMobile, actions }), [isMobile, actions]);

  const emptyState = hasFilters ? (
    <EmptyState
      title="无匹配商品"
      reason="当前筛选条件下没有商品，可清除条件后重新查看。"
      action={<Button onClick={onClearFilters}>清除筛选</Button>}
    />
  ) : (
    <EmptyState title="暂无商品" reason="数据集中还没有任何商品记录，可稍后再来查看。" />
  );

  return (
    <>
      <PageHeader
        title="商品管理"
        description={`浏览与筛选演示数据集（共 ${total.toLocaleString('en-US')} 件）`}
      />
      <p className={styles.srOnly} aria-live="polite">
        {announcement}
      </p>

      <FilterToolbar onSearch={onSearch} onReset={onReset} total={total}>
        <Input
          className={styles.control}
          allowClear
          placeholder="搜索 商品名/编号"
          aria-label="搜索商品名或编号"
          value={keyword}
          onChange={(event) => onKeywordChange(event.target.value)}
          onPressEnter={onSearch}
        />
        <Select
          className={styles.controlSelect}
          allowClear
          placeholder="分类"
          aria-label="按分类筛选"
          value={categoryFilter}
          onChange={(value) => onCategoryFilterChange(value as ProductCategory | undefined)}
          options={CATEGORY_OPTIONS}
        />
        <Select
          className={styles.controlSelect}
          allowClear
          placeholder="状态"
          aria-label="按状态筛选"
          value={statusFilter}
          onChange={(value) => onStatusFilterChange(value as ProductStatus | undefined)}
          options={STATUS_OPTIONS}
        />
      </FilterToolbar>

      <div className={styles.modeBar}>
        <span className={styles.modeLabel}>展示模式</span>
        <Segmented
          value={mode}
          onChange={(value) => onModeChange(value as DisplayMode)}
          options={[
            { label: '普通列表', value: 'normal' },
            { label: '虚拟列表', value: 'virtual' },
          ]}
          aria-label="展示模式"
        />
        <span className={styles.modeNote}>
          当前：{mode === 'normal' ? '普通（分页浏览）' : '虚拟（滚动流畅）'}
        </span>
      </div>

      <Card className={styles.listCard}>
        {status === 'loading' ? (
          <ProductsSkeleton isMobile={isMobile} />
        ) : listError ? (
          <ErrorState title="商品列表加载失败" detail={listError} onRetry={onRetryList} />
        ) : mode === 'virtual' ? (
          products.length === 0 ? (
            emptyState
          ) : (
            <VirtualProductList products={products} isMobile={isMobile} onDetail={onDetail} />
          )
        ) : (
          <Table<Product>
            rowKey="id"
            columns={columns}
            dataSource={products}
            scroll={{ x: true }}
            locale={{ emptyText: emptyState }}
            pagination={{
              current: page,
              pageSize,
              total,
              pageSizeOptions: ['10', '20', '50'],
              showSizeChanger: !isMobile,
              onChange: onPageChange,
            }}
          />
        )}
      </Card>
    </>
  );
}

export default ProductsView;
