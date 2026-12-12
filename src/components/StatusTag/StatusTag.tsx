import { Tag } from 'antd';
import { STATUS_TONE_VARS } from './statusTone';
import type { StatusTone } from './statusTone';
import styles from './StatusTag.module.less';

export type { StatusTone } from './statusTone';

interface StatusTagProps {
  /** 语义色（spec §2.2 映射表，见 statusTone.ts）。 */
  tone: StatusTone;
  /** 文案来自业务枚举；string 类型强制标签始终有可读文本（AC-6）。 */
  children: string;
}

/**
 * 状态标签（spec §2.2）：antd Tag + 圆点，small 尺寸，
 * 颜色由 STATUS_TONE_VARS 按语义映射，不依赖颜色单独传达状态（另有文案）。
 */
function StatusTag({ tone, children }: StatusTagProps) {
  return (
    <Tag className={styles.statusTag} style={STATUS_TONE_VARS[tone]}>
      <span className={styles.dot} aria-hidden="true" />
      {children}
    </Tag>
  );
}

export default StatusTag;
