import { Skeleton } from 'antd';
import { VIRTUAL_GRID, VIRTUAL_HEADERS } from './productColumns';
import styles from './ProductsSkeleton.module.less';

/** 骨架行数（首屏占位，spec §5.2 表格用行骨架）。 */
const SKELETON_ROWS = 5;

interface ProductsSkeletonProps {
  /** <768px：表头随移动 4 列策略降列（spec §4.3）。 */
  isMobile: boolean;
}

/**
 * 商品列表首屏骨架（spec §5.2）：表头静态可见 + 行骨架；
 * 表头网格与虚拟列表同源（VIRTUAL_GRID），加载完成切表格不跳列。
 * role="status" 让读屏获知加载中。
 */
function ProductsSkeleton({ isMobile }: ProductsSkeletonProps) {
  const grid = isMobile ? VIRTUAL_GRID.mobile : VIRTUAL_GRID.desktop;
  const labels = isMobile ? VIRTUAL_HEADERS.mobile : VIRTUAL_HEADERS.desktop;

  return (
    <div className={styles.skeleton} role="status" aria-label="商品列表加载中">
      <span className={styles.srOnly}>商品列表加载中</span>
      <div
        className={styles.head}
        aria-hidden="true"
        style={{ gridTemplateColumns: grid.template }}
      >
        {labels.map((label) => (
          <span key={label} className={styles.headCell}>
            {label}
          </span>
        ))}
      </div>
      <div className={styles.rows} aria-hidden="true">
        {Array.from({ length: SKELETON_ROWS }, (_, index) => (
          <div key={index} className={styles.row}>
            <Skeleton active title={false} paragraph={{ rows: 1 }} />
          </div>
        ))}
      </div>
    </div>
  );
}

export default ProductsSkeleton;
