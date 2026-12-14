import { Skeleton } from 'antd';
import { buildUserColumns } from './userColumns';
import styles from './UsersSkeleton.module.less';

/** 骨架行数（首屏占位，spec §5.2 表格用行骨架）。 */
const SKELETON_ROWS = 5;

const HEADER_LABELS = ['用户名', '邮箱', '角色', '状态', '创建时间', '操作'];

interface UsersSkeletonProps {
  /** <768px：随移动 3 列策略降列（spec §4.3）。 */
  isMobile?: boolean;
}

/** 骨架只取列宽，render 不会被调用 —— 传空操作即可。 */
const WIDTH_ONLY_ACTIONS = {
  onDetail: () => {},
  onEdit: () => {},
  onDelete: () => {},
};

/**
 * 用户列表首屏骨架（spec §5.2）：表头静态可见 + 行骨架；
 * 表头网格与 buildUserColumns 列宽同源（操作列 190fr，加载完成切表格不跳列）；
 * role="status" 让读屏获知加载中。数据到达后由表格替换，不整页闪烁。
 */
function UsersSkeleton({ isMobile = false }: UsersSkeletonProps) {
  // 列宽同源派生：桌面 6 轨 = 真实列宽（fr + minmax(0) 保持窄容器等比收缩、不撑破卡片）；
  // 移动 3 轨沿用调优模板（用户名弹性 / 状态 100 / 操作 150，骨架不随表格横向滚动）。
  const gridTemplateColumns = isMobile
    ? '1fr 100px 150px'
    : buildUserColumns({ isMobile: false, sortOrder: null, actions: WIDTH_ONLY_ACTIONS })
        .map((column) => `minmax(0, ${String(column.width ?? 100)}fr)`)
        .join(' ');

  return (
    <div className={styles.skeleton} role="status" aria-label="用户列表加载中">
      <span className={styles.srOnly}>用户列表加载中</span>
      <div className={styles.head} aria-hidden="true" style={{ gridTemplateColumns }}>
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
