import type { ReactNode } from 'react';
import { NavLink } from 'react-router';
import { Tooltip } from 'antd';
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

interface SidebarNavProps {
  /** 折叠态：仅图标 + Tooltip（spec §2.4）。 */
  collapsed?: boolean;
  /** 点击导航项后回调（抽屉中用于关闭抽屉）。 */
  onNavigate?: () => void;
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
function SidebarNav({ collapsed = false, onNavigate }: SidebarNavProps) {
  return (
    <nav
      className={`${styles.nav} ${collapsed ? styles.collapsed : ''}`.trim()}
      aria-label="主导航"
    >
      {NAV_ITEMS.map(({ path, label, icon }) => {
        const link = (
          <NavLink
            key={path}
            to={path}
            end={path === '/'}
            className={styles.navLink}
            title={collapsed ? undefined : label}
            onClick={onNavigate}
          >
            <span className={styles.navIcon} aria-hidden="true">
              {icon}
            </span>
            {!collapsed && <span className={styles.navLabel}>{label}</span>}
          </NavLink>
        );
        return collapsed ? (
          <Tooltip key={`${path}-tip`} title={label} placement="right">
            {link}
          </Tooltip>
        ) : (
          link
        );
      })}
    </nav>
  );
}

export default SidebarNav;
