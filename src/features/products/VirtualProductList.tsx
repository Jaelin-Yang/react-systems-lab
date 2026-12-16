import { memo, useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';
import type { Product } from '@/api/products';
import {
  VIRTUAL_GRID,
  VIRTUAL_HEADERS,
  renderActionsCell,
  renderCategoryCell,
  renderImageCell,
  renderMergedCell,
  renderNameCell,
  renderPriceCell,
  renderStatusCell,
  renderStockCell,
} from './productColumns';
import styles from './VirtualProductList.module.less';

/** 行高（px，含分隔线；全局 border-box，与普通模式行高一致）。 */
const ROW_HEIGHT = 56;
/** 视口上下各多渲染的行数（滚动缓冲区，与迁移前 UI-06 行为一致）。 */
const OVERSCAN = 5;
/** 对比区最小高度兜底：任何断点不得塌陷（spec §4.3）。 */
const MIN_HEIGHT = 320;
/** SSR / 首帧默认视口高（高度策略生效前的窗口估计，作 initialRect）。 */
const DEFAULT_VIEWPORT_H = 640;
/** SSR / 首帧默认视口宽（同上，让首帧即可算出渲染窗口）。 */
const DEFAULT_VIEWPORT_W = 1024;
/** 底部留白（px），避免滚动容器贴死视口底边。 */
const BOTTOM_GAP = 24;

interface VirtualProductListProps {
  /** 已筛选的完整数据集（虚拟模式不分页，spec §4.3）。 */
  products: Product[];
  isMobile: boolean;
  onDetail: (product: Product) => void;
}

/** 一行的单元格内容（与 Table 列复用同一套 render，保证两模式视觉一致）。 */
function buildRowCells(
  product: Product,
  isMobile: boolean,
  onDetail: (product: Product) => void,
): ReactNode[] {
  if (isMobile) {
    return [
      <span key="product" role="cell">
        {renderMergedCell(product)}
      </span>,
      <span key="price" role="cell">
        {renderPriceCell(product)}
      </span>,
      <span key="status" role="cell">
        {renderStatusCell(product)}
      </span>,
      <span key="actions" role="cell">
        {renderActionsCell(product, onDetail)}
      </span>,
    ];
  }
  return [
    <span key="image" role="cell">
      {renderImageCell(product)}
    </span>,
    <span key="name" role="cell">
      {renderNameCell(product)}
    </span>,
    <span key="category" role="cell">
      {renderCategoryCell(product)}
    </span>,
    <span key="price" role="cell">
      {renderPriceCell(product)}
    </span>,
    <span key="stock" role="cell">
      {renderStockCell(product)}
    </span>,
    <span key="status" role="cell">
      {renderStatusCell(product)}
    </span>,
    <span key="actions" role="cell">
      {renderActionsCell(product, onDetail)}
    </span>,
  ];
}

/**
 * 虚拟列表对比区（wireframe §3，性能演示入口）：@tanstack/react-virtual
 * 迁移（裁定 2），固定行高 56px、overscan 5，迁移后零手写窗口化逻辑。
 * - 仅渲染视口 ± 缓冲行，5,000+ 首渲不整卡卡死；
 * - 表头 sticky 吸顶，表头与行在同一滚动容器、同一网格模板（VIRTUAL_GRID），
 *   横向滚动同轨，防表头错位；
 * - 高度策略：CSS 变量 --virtual-h 回退 `calc(100vh - 360px)` + min-height 320px
 *   兜底，客户端按「视口高 − scroller 顶部文档位置 − 底部留白」覆盖，
 *   任何断点不得塌陷（spec §4.3）；
 * - SSR：initialRect 让首帧即按 640px 视口算出渲染窗口（不等 ResizeObserver）。
 */
export function VirtualProductList({ products, isMobile, onDetail }: VirtualProductListProps) {
  const scrollerRef = useRef<HTMLDivElement>(null);

  const virtualizer = useVirtualizer({
    count: products.length,
    getScrollElement: () => scrollerRef.current,
    estimateSize: () => ROW_HEIGHT,
    overscan: OVERSCAN,
    initialRect: { width: DEFAULT_VIEWPORT_W, height: DEFAULT_VIEWPORT_H },
  });

  // 高度策略（spec §4.3：容器高 = 视口高 − 固定头部后计算）。
  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return undefined;
    const apply = () => {
      const topDoc = el.getBoundingClientRect().top + window.scrollY;
      const height = Math.max(MIN_HEIGHT, Math.round(window.innerHeight - topDoc - BOTTOM_GAP));
      el.style.setProperty('--virtual-h', `${height}px`);
    };
    apply();
    window.addEventListener('resize', apply);
    const observer = new ResizeObserver(apply);
    observer.observe(document.body);
    return () => {
      window.removeEventListener('resize', apply);
      observer.disconnect();
    };
  }, []);

  // 数据集变化（筛选/模式切换）时滚动位置归零（UI-06 行为保持）。
  useEffect(() => {
    const el = scrollerRef.current;
    if (el) el.scrollTop = 0;
  }, [products]);

  const total = products.length;
  const grid = isMobile ? VIRTUAL_GRID.mobile : VIRTUAL_GRID.desktop;
  const gridStyle = {
    gridTemplateColumns: grid.template,
    minWidth: grid.minWidth,
  };
  const headers = isMobile ? VIRTUAL_HEADERS.mobile : VIRTUAL_HEADERS.desktop;
  const virtualRows = virtualizer.getVirtualItems();

  return (
    <div
      ref={scrollerRef}
      className={styles.scroller}
      role="table"
      aria-label="商品列表（虚拟滚动）"
      aria-rowcount={total + 1}
    >
      <div className={styles.header} role="row" aria-rowindex={1} style={gridStyle}>
        {headers.map((label) => (
          <span key={label} className={styles.headCell} role="columnheader">
            {label}
          </span>
        ))}
      </div>
      <div
        className={styles.canvas}
        role="presentation"
        style={{ height: virtualizer.getTotalSize() }}
      >
        {virtualRows.map((virtualRow) => {
          const product = products[virtualRow.index];
          if (!product) return null;
          return (
            // 行本身不可交互：详情走单元格内「详情」按钮（唯一键盘/指针路径）。
            <div
              key={product.id}
              className={styles.row}
              role="row"
              aria-rowindex={virtualRow.index + 2}
              style={{ ...gridStyle, transform: `translateY(${virtualRow.start}px)` }}
            >
              {buildRowCells(product, isMobile, onDetail)}
            </div>
          );
        })}
      </div>
    </div>
  );
}

// T23：键击只改 keywordInput（受控回显），列表 props（products/isMobile/onDetail）
// 引用不变 → memo bailout，避免每次键击重建窗口行（成对实测见
// docs/performance-report.md T23；命名导出保留为未 memo 实现供测试对照）。
export default memo(VirtualProductList);
