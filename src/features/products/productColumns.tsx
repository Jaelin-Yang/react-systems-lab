import type { ReactNode } from 'react';
import { Button } from 'antd';
import type { TableProps } from 'antd';
import StatusTag from '@/components/StatusTag/StatusTag';
import type { StatusTone } from '@/components/StatusTag/statusTone';
import ProductThumb from './ProductThumb';
import type { DemoProduct, ProductStatus } from './placeholderData';
import { CATEGORY_LABELS, STATUS_LABELS, productImageSrc } from './placeholderData';
import styles from './productColumns.module.less';

/** 状态 → StatusTag 语义色（在售 success / 下架 default，spec §2.2）。 */
export function productStatusTone(status: ProductStatus): StatusTone {
  return status === 'on_sale' ? 'success' : 'default';
}

/**
 * 虚拟列表行网格（与普通表格列宽同源）：表头 / 行 / 骨架共用一套列，
 * 模式切换只换渲染机制、不换列结构（wireframe §3 对比区）。
 * minWidth = 轨道 + gap + 卡片内边距；不足时容器横向滚动，表头与行同轨不错位。
 */
export const VIRTUAL_GRID = {
  desktop: { template: '72px minmax(180px, 1fr) 96px 108px 84px 96px 92px', minWidth: 824 },
  mobile: { template: 'minmax(140px, 1fr) 96px 88px 88px', minWidth: 472 },
} as const;

/** 各断点表头标签（与 buildProductColumns 列一一对应）。 */
export const VIRTUAL_HEADERS = {
  desktop: ['图片', '商品名称', '分类', '价格', '库存', '状态', '操作'],
  mobile: ['商品名称', '价格', '状态', '操作'],
};

// ---------- 单元格内容（Table 列与虚拟行复用，保证两模式视觉一致） ----------

export function renderImageCell(product: DemoProduct): ReactNode {
  return <ProductThumb src={productImageSrc(product)} alt={product.name} size={40} />;
}

export function renderNameCell(product: DemoProduct): ReactNode {
  return <span className={styles.name}>{product.name}</span>;
}

/** 移动端「图片 + 名称」合并单元（spec §4.3）。 */
export function renderMergedCell(product: DemoProduct): ReactNode {
  return (
    <span className={styles.mergedCell}>
      <ProductThumb src={productImageSrc(product)} alt={product.name} size={40} />
      <span className={styles.name}>{product.name}</span>
    </span>
  );
}

export function renderCategoryCell(product: DemoProduct): ReactNode {
  return <span className={styles.category}>{CATEGORY_LABELS[product.category]}</span>;
}

export function renderPriceCell(product: DemoProduct): ReactNode {
  return <span className={styles.price}>¥{product.price.toFixed(2)}</span>;
}

export function renderStockCell(product: DemoProduct): ReactNode {
  return <span className={styles.stock}>{product.stock}</span>;
}

export function renderStatusCell(product: DemoProduct): ReactNode {
  return (
    <StatusTag tone={productStatusTone(product.status)}>{STATUS_LABELS[product.status]}</StatusTag>
  );
}

export function renderActionsCell(
  product: DemoProduct,
  onDetail: (product: DemoProduct) => void,
): ReactNode {
  return (
    <span className={styles.actionRow}>
      <Button
        className={styles.actionBtn}
        type="text"
        size="small"
        onClick={(event) => {
          // 行本身也可点击打开详情；按钮阻止冒泡避免重复触发。
          event.stopPropagation();
          onDetail(product);
        }}
      >
        详情
      </Button>
    </span>
  );
}

// ---------- antd Table 列策略 ----------

interface ProductColumnActions {
  onDetail: (product: DemoProduct) => void;
}

interface BuildProductColumnsOptions {
  /** <768px：图片+名称合并，隐藏分类/库存（spec §4.3）。 */
  isMobile: boolean;
  actions: ProductColumnActions;
}

type ProductColumn = NonNullable<TableProps<DemoProduct>['columns']>[number];

/**
 * 商品表格列（纯函数，便于单测桌面/移动两套列策略）。
 * 桌面 7 列（操作列右固定）；移动 4 列（图文合并）；操作仅「详情」（无商品 CRUD）。
 */
export function buildProductColumns({
  isMobile,
  actions,
}: BuildProductColumnsOptions): ProductColumn[] {
  const actionsColumn: ProductColumn = {
    key: 'actions',
    title: '操作',
    width: isMobile ? 88 : 92,
    fixed: isMobile ? undefined : 'right',
    render: (_value: unknown, product: DemoProduct): ReactNode =>
      renderActionsCell(product, actions.onDetail),
  };

  if (isMobile) {
    return [
      {
        key: 'product',
        title: '商品名称',
        render: (_value: unknown, product: DemoProduct): ReactNode => renderMergedCell(product),
      },
      {
        key: 'price',
        title: '价格',
        width: 96,
        render: (_value: unknown, product: DemoProduct): ReactNode => renderPriceCell(product),
      },
      {
        key: 'status',
        title: '状态',
        width: 88,
        render: (_value: unknown, product: DemoProduct): ReactNode => renderStatusCell(product),
      },
      actionsColumn,
    ];
  }

  return [
    {
      key: 'image',
      title: '图片',
      width: 72,
      render: (_value: unknown, product: DemoProduct): ReactNode => renderImageCell(product),
    },
    {
      key: 'name',
      title: '商品名称',
      ellipsis: true,
      render: (_value: unknown, product: DemoProduct): ReactNode => renderNameCell(product),
    },
    {
      key: 'category',
      title: '分类',
      width: 96,
      render: (_value: unknown, product: DemoProduct): ReactNode => renderCategoryCell(product),
    },
    {
      key: 'price',
      title: '价格',
      width: 108,
      render: (_value: unknown, product: DemoProduct): ReactNode => renderPriceCell(product),
    },
    {
      key: 'stock',
      title: '库存',
      width: 84,
      render: (_value: unknown, product: DemoProduct): ReactNode => renderStockCell(product),
    },
    {
      key: 'status',
      title: '状态',
      width: 96,
      render: (_value: unknown, product: DemoProduct): ReactNode => renderStatusCell(product),
    },
    actionsColumn,
  ];
}
