import { CodeOutlined } from '@ant-design/icons';
import SidebarNav from '@/app/layouts/SidebarNav';
import styles from './Sidebar.module.less';

/**
 * 侧栏（spec §3.2）：Logo 区（64px）+ 主导航 + 底部区（版本号）。
 * 折叠按钮与窄屏 Drawer 复用随后续步骤接入。
 */
function Sidebar() {
  return (
    <aside className={styles.sidebar}>
      <div className={styles.logo}>
        <CodeOutlined className={styles.logoIcon} aria-hidden="true" />
        <span className={styles.logoText}>React Systems Lab</span>
      </div>
      <SidebarNav />
      <div className={styles.footer}>
        <span className={styles.version}>v0.0.1</span>
      </div>
    </aside>
  );
}

export default Sidebar;
