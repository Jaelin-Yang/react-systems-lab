import { Skeleton, Spin } from 'antd';
import styles from './PageLoading.module.less';

interface PageLoadingProps {
  /**
   * page = 首屏区块 Skeleton（spec §5.2）；inline = 局部刷新 Spin，不整页闪烁。
   */
  variant?: 'page' | 'inline';
  /** 加载提示文案（供无障碍与可见标签）。 */
  label?: string;
}

/**
 * 加载态（spec §5.2）：首屏用 Skeleton 区块占位，局部刷新用 Spin，
 * 两者都带 role="status" 让读屏获知加载中。
 */
function PageLoading({ variant = 'page', label = '页面加载中' }: PageLoadingProps) {
  if (variant === 'inline') {
    return (
      <span className={styles.inline} role="status" aria-label={label}>
        <Spin size="small" />
        <span className={styles.inlineLabel}>{label}</span>
      </span>
    );
  }

  return (
    <div className={styles.page} role="status" aria-label={label}>
      <span className={styles.srOnly}>{label}</span>
      <Skeleton active title={false} paragraph={{ rows: 4 }} />
    </div>
  );
}

export default PageLoading;
