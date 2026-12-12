import type { ReactNode } from 'react';
import { Button } from 'antd';
import styles from './FilterToolbar.module.less';

interface FilterToolbarProps {
  /**
   * 筛选控件区（搜索输入、Select 等）；控件宽度由调用方按 spec §3.4 设定
   * （搜索 240px、筛选 160px）。
   */
  children: ReactNode;
  /** 搜索回调；不传则不渲染搜索按钮。 */
  onSearch?: () => void;
  /** 重置回调（清空全部条件并立即生效，spec §5.2）；不传则不渲染。 */
  onReset?: () => void;
  /** 当前条件下的结果条数（实时反映，右对齐「共 N 条」）。 */
  total?: number;
}

/**
 * 筛选工具条（spec §5.2）：一行 [控件…][搜索 primary][重置 text] ……（右）共 N 条；
 * <768px 纵排满宽。计数带 aria-live，条件变化时播报。
 */
function FilterToolbar({ children, onSearch, onReset, total }: FilterToolbarProps) {
  return (
    <div className={styles.toolbar} role="search">
      <div className={styles.controls}>
        {children}
        {onSearch && (
          <Button type="primary" onClick={onSearch}>
            搜索
          </Button>
        )}
        {onReset && (
          <Button type="text" onClick={onReset}>
            重置
          </Button>
        )}
      </div>
      <div className={styles.meta}>
        {typeof total === 'number' && (
          <span className={styles.total} aria-live="polite">
            共 {total} 条
          </span>
        )}
      </div>
    </div>
  );
}

export default FilterToolbar;
