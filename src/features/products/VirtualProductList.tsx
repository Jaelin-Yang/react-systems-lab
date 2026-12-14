import { useEffect, useRef, useState } from 'react';
import type { ReactNode, UIEvent } from 'react';
import type { DemoProduct } from './placeholderData';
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
/** 视口上下各多渲染的行数（滚动缓冲区）。 */
const OVERSCAN = 5;
/** 对比区最小高度兜底：任何断点不得塌陷（spec §4.3）。 */
const MIN_HEIGHT = 320;
/** SSR / 首帧默认视口高（JS 高度策略生效前的窗口估计）。 */
const DEFAULT_VIEWPORT_H = 640;
/** 底部留白（px），避免滚动容器贴死视口底边。 */
const BOTTOM_GAP = 24;

interface VirtualProductListProps {
  /** 已筛选的完整数据集（虚拟模式不分页，spec §4.3）。 */
  products: DemoProduct[];
  isMobile: boolean;
  onDetail: (product: DemoProduct) => void;
}

/** 一行的单元格内容（与 Table 列复用同一套 render，保证两模式视觉一致）。 */
function buildRowCells(
  product: DemoProduct,
  isMobile: boolean,
  onDetail: (product: DemoProduct) => void,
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
 * 虚拟列表对比区（wireframe §3，性能演示入口，零依赖窗口化）：
 * - 仅渲染视口 ± 缓冲区行，5,000+ 首渲不整卡卡死；
 * - 表头 sticky 吸顶，表头与行在同一滚动容器、同一网格模板（VIRTUAL_GRID），
 *   横向滚动同轨，防表头错位；
 * - 高度策略：CSS 变量 --virtual-h 回退 `calc(100vh - 360px)` + min-height 320px
 *   兜底，客户端按「视口高 − scroller 顶部文档位置 − 底部留白」覆盖，
 *   任何断点不得塌陷（spec §4.3）。
 */
function VirtualProductList({ products, isMobile, onDetail }: VirtualProductListProps) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  // scrollTop 与产生它的 products 身份绑定：数据集变化时按身份派生回 0，
  // 无需在 effect 里同步 setState（避免级联渲染）。
  const [scrollState, setScrollState] = useState<{ top: number; products: DemoProduct[] }>({
    top: 0,
    products,
  });
  const [viewportH, setViewportH] = useState(DEFAULT_VIEWPORT_H);

  // 滚动 rAF 节流：滚动事件按帧合并，仅在 scrollTop 实际变化时 setState。
  const scrollRafRef = useRef<number | null>(null);
  const pendingTopRef = useRef(0);

  const handleScroll = (event: UIEvent<HTMLDivElement>) => {
    pendingTopRef.current = event.currentTarget.scrollTop;
    if (scrollRafRef.current !== null) return;
    scrollRafRef.current = requestAnimationFrame(() => {
      scrollRafRef.current = null;
      const top = pendingTopRef.current;
      setScrollState((prev) =>
        prev.top === top && prev.products === products ? prev : { top, products },
      );
    });
  };

  useEffect(() => {
    return () => {
      if (scrollRafRef.current !== null) cancelAnimationFrame(scrollRafRef.current);
    };
  }, []);

  // 高度策略（spec §4.3：容器高 = 视口高 − 固定头部后计算）。
  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return undefined;
    const apply = () => {
      const topDoc = el.getBoundingClientRect().top + window.scrollY;
      const height = Math.max(MIN_HEIGHT, Math.round(window.innerHeight - topDoc - BOTTOM_GAP));
      el.style.setProperty('--virtual-h', `${height}px`);
      setViewportH(el.clientHeight || height);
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

  // 数据集变化（筛选/模式切换）时 DOM 滚动位置归零；状态侧由 scrollState 派生。
  useEffect(() => {
    const el = scrollerRef.current;
    if (el) el.scrollTop = 0;
  }, [products]);

  const scrollTop = scrollState.products === products ? scrollState.top : 0;
  const total = products.length;
  const startIndex = Math.max(0, Math.floor(scrollTop / ROW_HEIGHT) - OVERSCAN);
  const visibleCount = Math.ceil(viewportH / ROW_HEIGHT) + OVERSCAN * 2;
  const endIndex = Math.min(total, startIndex + visibleCount);
  const visible = products.slice(startIndex, endIndex);

  const grid = isMobile ? VIRTUAL_GRID.mobile : VIRTUAL_GRID.desktop;
  const gridStyle = {
    gridTemplateColumns: grid.template,
    minWidth: grid.minWidth,
  };
  const headers = isMobile ? VIRTUAL_HEADERS.mobile : VIRTUAL_HEADERS.desktop;

  return (
    <div
      ref={scrollerRef}
      className={styles.scroller}
      role="table"
      aria-label="商品列表（虚拟滚动）"
      aria-rowcount={total + 1}
      onScroll={handleScroll}
    >
      <div className={styles.header} role="row" aria-rowindex={1} style={gridStyle}>
        {headers.map((label) => (
          <span key={label} className={styles.headCell} role="columnheader">
            {label}
          </span>
        ))}
      </div>
      <div className={styles.canvas} role="presentation" style={{ height: total * ROW_HEIGHT }}>
        <div
          className={styles.window}
          role="presentation"
          style={{ transform: `translateY(${startIndex * ROW_HEIGHT}px)` }}
        >
          {visible.map((product, index) => (
            // 行本身不可交互：详情走单元格内「详情」按钮（唯一键盘/指针路径，避免重复触发）。
            <div
              key={product.id}
              className={styles.row}
              role="row"
              aria-rowindex={startIndex + index + 2}
              style={gridStyle}
            >
              {buildRowCells(product, isMobile, onDetail)}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export default VirtualProductList;
