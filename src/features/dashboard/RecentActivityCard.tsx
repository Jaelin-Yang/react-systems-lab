import { memo } from 'react';
import { Button } from 'antd';
import { RightOutlined } from '@ant-design/icons';
import EmptyState from '@/components/EmptyState/EmptyState';
import type { ActivityItem } from '@/api/dashboard';
import styles from './RecentActivityCard.module.less';

/** 折叠时展示的活动条数（线框 UI-04 前 3 条）。 */
const COLLAPSED_COUNT = 3;

interface RecentActivityCardProps {
  items: readonly ActivityItem[];
  /** 展开状态由页面持有（受控），切换不丢其他区块状态。 */
  expanded: boolean;
  onToggle: () => void;
}

/**
 * 最近活动卡（线框 UI-04）：状态点 + 事件文字 + 相对时间；
 * 「全部」展开更多条目（无独立活动列表页，故为页内展开）。
 * 空态为 EmptyState（spec §5.3：原因 + 下一步）。
 *
 * T22（BETE-31 AC-2）：memo 化，前提是 onToggle 为稳定引用
 * （DashboardPage 的 handleToggleActivity 走 useCallback ——
 * 内联箭头会击穿 memo，成对实测见性能报告 T22）。
 */
export function RecentActivityCard({ items, expanded, onToggle }: RecentActivityCardProps) {
  const visible = expanded ? items : items.slice(0, COLLAPSED_COUNT);

  return (
    <section className={styles.panel}>
      <div className={styles.head}>
        <h2 className={styles.title}>最近活动</h2>
        {items.length > COLLAPSED_COUNT && (
          <Button type="text" size="small" aria-expanded={expanded} onClick={onToggle}>
            {expanded ? '收起' : '全部'}
            <RightOutlined
              className={expanded ? styles.chevronExpanded : styles.chevron}
              aria-hidden="true"
            />
          </Button>
        )}
      </div>

      <div className={styles.body}>
        {items.length === 0 ? (
          <EmptyState
            title="暂无最近活动"
            reason="平台还没有产生新的事件，可在右上角「刷新数据」后重试。"
          />
        ) : (
          <ul className={styles.list}>
            {visible.map((item) => (
              <li key={item.id} className={styles.item}>
                <span className={styles.dot} data-tone={item.tone} aria-hidden="true" />
                <span className={styles.text}>
                  <span className={styles.actor}>{item.actor}</span> {item.action}
                </span>
                <span className={styles.time}>{item.time}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

export default memo(RecentActivityCard);
