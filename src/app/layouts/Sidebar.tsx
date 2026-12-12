import { CodeOutlined, LeftOutlined, RightOutlined } from '@ant-design/icons';
import { Tooltip } from 'antd';
import SidebarNav from '@/app/layouts/SidebarNav';
import styles from './Sidebar.module.less';

interface SidebarProps {
  /** 折叠态（64px 图标栏）：仅显示图标与折叠按钮（spec §3.2 / §2.4）。 */
  collapsed: boolean;
  /** 折叠切换；抽屉复用时不传（移动端无折叠语义）。 */
  onToggleCollapse?: () => void;
  /** 点击导航项后的回调（抽屉中用于关闭抽屉）。 */
  onNavigate?: () => void;
}

/**
 * 侧栏（spec §3.2）：Logo 区（64px）+ 主导航 + 底部区（折叠按钮、版本号）。
 * 固定定位在 Shell 的槽位内；窄屏 Drawer 中作为内容复用。
 */
function Sidebar({ collapsed, onToggleCollapse, onNavigate }: SidebarProps) {
  const toggleLabel = collapsed ? '展开侧栏' : '折叠侧栏';

  return (
    <aside className={`${styles.sidebar} ${collapsed ? styles.collapsed : ''}`.trim()}>
      <div className={styles.logo}>
        <CodeOutlined className={styles.logoIcon} aria-hidden="true" />
        <span className={styles.logoText}>React Systems Lab</span>
      </div>
      <SidebarNav collapsed={collapsed} onNavigate={onNavigate} />
      <div className={styles.footer}>
        {onToggleCollapse && (
          <Tooltip title={toggleLabel}>
            <button
              type="button"
              className={styles.collapseBtn}
              aria-label={toggleLabel}
              onClick={onToggleCollapse}
            >
              {collapsed ? <RightOutlined /> : <LeftOutlined />}
            </button>
          </Tooltip>
        )}
        <span className={styles.version}>v0.0.1</span>
      </div>
    </aside>
  );
}

export default Sidebar;
