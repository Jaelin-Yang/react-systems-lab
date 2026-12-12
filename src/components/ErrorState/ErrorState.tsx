import { Button } from 'antd';
import styles from './ErrorState.module.less';

interface ErrorStateProps {
  /** 错误摘要标题（人话，不贴堆栈）。 */
  title: string;
  /** 错误上下文说明（14px 摘要，spec §5.2）。 */
  description?: string;
  /** 可折叠的技术细节（原始消息/请求状态码等）。 */
  detail?: string;
  /** 重试回调；AC-5 要求重试入口始终存在，故为必填。 */
  onRetry: () => void;
}

/**
 * 错误态（spec §5.2）：错误摘要 14px 人话 + 重试 primary 按钮恒在（AC-5）
 * + 可折叠错误上下文；role="alert" 让读屏即时获知。
 */
function ErrorState({ title, description, detail, onRetry }: ErrorStateProps) {
  return (
    <div className={styles.errorState} role="alert">
      <p className={styles.title}>{title}</p>
      {description && <p className={styles.description}>{description}</p>}
      {detail && (
        <details className={styles.details}>
          <summary className={styles.summary}>错误详情</summary>
          <pre className={styles.detailBody}>{detail}</pre>
        </details>
      )}
      <div className={styles.actions}>
        <Button type="primary" onClick={onRetry}>
          重试
        </Button>
      </div>
    </div>
  );
}

export default ErrorState;
