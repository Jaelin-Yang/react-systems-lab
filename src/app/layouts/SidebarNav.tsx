import type { ReactNode } from 'react';
import { NavLink } from 'react-router';
import {
  DashboardOutlined,
  ExperimentOutlined,
  SettingOutlined,
  ShoppingOutlined,
  TeamOutlined,
} from '@ant-design/icons';
import styles from './SidebarNav.module.less';

interface NavItem {
  path: string;
  label: string;
  icon: ReactNode;
}

/** 一级导航顺序固定（spec §1 sitemap）。 */
const NAV_ITEMS: NavItem[] = [
  { path: '/', label: 'Dashboard', icon: <DashboardOutlined /> },
  { path: '/users', label: '用户管理', icon: <TeamOutlined /> },
  { path: '/products', label: '商品管理', icon: <ShoppingOutlined /> },
  { path: '/playground', label: 'Engineering Playground', icon: <ExperimentOutlined /> },
  { path: '/settings', label: '系统设置', icon: <SettingOutlined /> },
];

/**
 * 侧栏主导航（spec §3.2 / §5.3 三态）：
 * NavLink 自动维护 aria-current="page"；默认 / Hover / 选中 / 焦点环见样式。
 */
function SidebarNav() {
  return (
    <nav className={styles.nav} aria-label="主导航">
      {NAV_ITEMS.map(({ path, label, icon }) => (
        <NavLink key={path} to={path} end={path === '/'} className={styles.navLink} title={label}>
          <span className={styles.navIcon} aria-hidden="true">
            {icon}
          </span>
          <span className={styles.navLabel}>{label}</span>
        </NavLink>
      ))}
    </nav>
  );
}

export default SidebarNav;
