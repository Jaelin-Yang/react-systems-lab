import type { ReactNode } from 'react';
import styles from './PageHeader.module.less';

interface PageHeaderProps {
  /** 页面标题：每页唯一 h1（spec §6 标题层级）。 */
  title: string;
  /** 一行描述；超出省略并以 title 提供完整名称。 */
  description?: string;
  /** 操作区（主/次按钮），与标题同一基线（spec §3.5）。 */
  actions?: ReactNode;
}

/**
 * 页头（spec §3.5）：标题 20/600 + 描述 14 次要色 + 右侧操作区，无面包屑（spec §1）。
 * 下边距 16px；<768px 操作区换行到标题下方、按钮满宽（spec §4.2）。
 */
function PageHeader({ title, description, actions }: PageHeaderProps) {
  return (
    <div className={styles.pageHeader}>
      <div className={styles.headline}>
        <div className={styles.titleGroup}>
          <h1 className={styles.title}>{title}</h1>
          {description && (
            <p className={styles.description} title={description}>
              {description}
            </p>
          )}
        </div>
        {actions && <div className={styles.actions}>{actions}</div>}
      </div>
    </div>
  );
}

export default PageHeader;
