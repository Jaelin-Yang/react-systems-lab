import { Skeleton } from 'antd';
import styles from './UsersSkeleton.module.less';

/** 骨架行数（首屏占位，spec §5.2 表格用行骨架）。 */
const SKELETON_ROWS = 5;

const HEADER_LABELS = ['用户名', '邮箱', '角色', '状态', '创建时间', '操作'];

/**
 * 用户列表首屏骨架（spec §5.2）：表头静态可见 + 行骨架；
 * role="status" 让读屏获知加载中。数据到达后由表格替换，不整页闪烁。
 */
function UsersSkeleton() {
  return (
    <div className={styles.skeleton} role="status" aria-label="用户列表加载中">
      <span className={styles.srOnly}>用户列表加载中</span>
      <div className={styles.head} aria-hidden="true">
        {HEADER_LABELS.map((label) => (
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

export default UsersSkeleton;
