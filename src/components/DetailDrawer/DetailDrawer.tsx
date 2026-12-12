import type { ReactNode } from 'react';
import { Button, Descriptions, Drawer } from 'antd';
import { QUERY_MOBILE, QUERY_TABLET, useMediaQuery } from '@/hooks/useMediaQuery';
import styles from './DetailDrawer.module.less';

export interface DetailItem {
  /** 字段名（次级 14，spec §5.2）。 */
  label: string;
  /** 字段值（主文字 14）。 */
  value: ReactNode;
}

interface DetailDrawerProps {
  open: boolean;
  /** 抽屉标题（一般为对象名）。 */
  title: string;
  /** 状态标签（通常传 StatusTag），与标题同行（spec §5.2）。 */
  status?: ReactNode;
  /** 描述列表条目，桌面两列。 */
  items: DetailItem[];
  onClose: () => void;
  /** 编辑入口（可选）；不传则底部只有关闭。 */
  onEdit?: () => void;
}

/**
 * 详情抽屉（spec §5.2）：桌面 480px / 平板 420px / <768px 全屏宽；
 * 标题 + 状态 Tag + 两列描述列表 + 底部（关闭 / 编辑）。
 * 焦点管理依赖 antd Drawer 默认（打开聚焦抽屉、关闭回还触发元素）。
 */
function DetailDrawer({ open, title, status, items, onClose, onEdit }: DetailDrawerProps) {
  const isMobile = useMediaQuery(QUERY_MOBILE);
  const isTablet = useMediaQuery(QUERY_TABLET);
  const width = isMobile ? '100%' : isTablet ? 420 : 480;

  return (
    <Drawer
      open={open}
      // antd Drawer 内部 mounted 门控导致 SSR 下打开态也不渲染；
      // forceRender={open} 让打开态在服务端渲染出内容（客户端行为不变）。
      forceRender={open}
      size={width}
      title={
        <span className={styles.titleRow}>
          <span className={styles.title}>{title}</span>
          {status}
        </span>
      }
      onClose={onClose}
      footer={
        <div className={styles.footer}>
          <Button onClick={onClose}>关闭</Button>
          {onEdit && (
            <Button type="primary" onClick={onEdit}>
              编辑
            </Button>
          )}
        </div>
      }
    >
      <Descriptions
        size="small"
        column={{ xs: 1, sm: 2 }}
        items={items.map((item) => ({
          key: item.label,
          label: item.label,
          children: item.value,
        }))}
      />
    </Drawer>
  );
}

export default DetailDrawer;
