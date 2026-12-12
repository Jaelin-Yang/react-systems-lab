import type { ReactNode } from 'react';
import { InboxOutlined } from '@ant-design/icons';
import styles from './EmptyState.module.less';

interface EmptyStateProps {
  /** 空态标题（说明当前「没有什么」）。 */
  title: string;
  /** 原因说明 + 下一步指引（AC-4：给用户「怎么办」）。 */
  reason?: string;
  /** 下一步主操作（AC-4）。 */
  action?: ReactNode;
  /** 自定义图标；缺省用 InboxOutlined 48px（spec §5.2）。 */
  icon?: ReactNode;
}

/**
 * 空状态（spec §5.2）：图标 48px #D1D5DB + 标题 16/600 + 原因 14 次级
 * + 可选下一步操作。标题用 p 而非标题标签，避免与页面唯一 h1 冲突（AC-8）。
 */
function EmptyState({ title, reason, action, icon }: EmptyStateProps) {
  return (
    <div className={styles.emptyState}>
      <span className={styles.icon} aria-hidden="true">
        {icon ?? <InboxOutlined />}
      </span>
      <p className={styles.title}>{title}</p>
      {reason && <p className={styles.reason}>{reason}</p>}
      {action && <div className={styles.action}>{action}</div>}
    </div>
  );
}

export default EmptyState;
