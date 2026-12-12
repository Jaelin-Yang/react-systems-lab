import type { ReactNode } from 'react';
import { Modal } from 'antd';
import styles from './ConfirmDialog.module.less';

interface ConfirmDialogProps {
  open: boolean;
  /** 标题应含操作对象名（spec §5.2：「标题包含对象名」）。 */
  title: string;
  /** 补充说明：删除谁、影响什么。 */
  description?: ReactNode;
  confirmText?: string;
  cancelText?: string;
  /** 危险操作（删除等）确认按钮标红（spec §5.2）。 */
  danger?: boolean;
  /** 提交中：确认按钮 loading，关闭（×/遮罩/ESC）禁用（AC-7）。 */
  submitting?: boolean;
  /** 提交失败：错误展示在对话框内且不关闭（AC-7）。 */
  error?: string | null;
  onConfirm: () => void;
  onCancel: () => void;
}

/**
 * 确认对话框（spec §5.2）：默认焦点在取消（cancelButtonProps.autoFocus，
 * 与 antd Confirm 同机制）；提交中确认 loading 且关闭入口禁用；
 * 失败不关框、错误以 role="alert" 展示（AC-7）。
 */
function ConfirmDialog({
  open,
  title,
  description,
  confirmText = '确认',
  cancelText = '取消',
  danger,
  submitting,
  error,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const isSubmitting = submitting === true;

  return (
    <Modal
      open={open}
      title={title}
      okText={confirmText}
      cancelText={cancelText}
      confirmLoading={isSubmitting}
      okButtonProps={{ danger }}
      cancelButtonProps={{ autoFocus: true }}
      closable={{ disabled: isSubmitting }}
      mask={{ closable: !isSubmitting }}
      keyboard={!isSubmitting}
      onOk={onConfirm}
      onCancel={onCancel}
      className={styles.confirmDialog}
    >
      {description && <p className={styles.description}>{description}</p>}
      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
    </Modal>
  );
}

export default ConfirmDialog;
