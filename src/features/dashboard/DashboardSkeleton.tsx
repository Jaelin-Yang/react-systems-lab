import { Skeleton } from 'antd';
import styles from './DashboardSkeleton.module.less';

/**
 * 首屏区块级骨架（spec §5.2 / §6：按页面区块形状定制，不做整页空白）。
 * role="status" 让读屏获知加载中；统计卡骨架为 3 行（spec §5.2）。
 */
function DashboardSkeleton() {
  return (
    <div className={styles.skeleton} role="status" aria-label="Dashboard 加载中">
      <span className={styles.srOnly}>Dashboard 加载中</span>
      <div className={styles.statGrid}>
        {['stat-a', 'stat-b', 'stat-c', 'stat-d'].map((key) => (
          <div key={key} className={styles.statCard}>
            <Skeleton active title={false} paragraph={{ rows: 3 }} />
          </div>
        ))}
      </div>
      <div className={styles.panels}>
        <div className={styles.panel}>
          <Skeleton active title paragraph={{ rows: 4 }} />
        </div>
        <div className={styles.panel}>
          <Skeleton active title paragraph={{ rows: 3 }} />
        </div>
      </div>
    </div>
  );
}

export default DashboardSkeleton;
