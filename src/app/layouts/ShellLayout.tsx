import { useCallback, useState } from 'react';
import { Outlet } from 'react-router';
import { Drawer } from 'antd';
import Header from '@/app/layouts/Header';
import Sidebar from '@/app/layouts/Sidebar';
import PageErrorBoundary from '@/components/PageErrorBoundary/PageErrorBoundary';
import { QUERY_MOBILE, QUERY_TABLET, useMediaQuery } from '@/hooks/useMediaQuery';
import styles from './ShellLayout.module.less';

/** 折叠状态持久化键（UI-08 系统设置后续可接管为可配置默认值）。 */
const SIDEBAR_COLLAPSED_KEY = 'rsl:sidebar-collapsed';

function readStoredCollapsed(): boolean | null {
  const raw = window.localStorage.getItem(SIDEBAR_COLLAPSED_KEY);
  if (raw === 'true') return true;
  if (raw === 'false') return false;
  return null;
}

/**
 * 应用 Shell（spec §3.1）：
 * 固定左侧 Sidebar + sticky Header + 主内容区（水平内边距随断点 24/16/12）。
 * - 折叠：桌面默认展开、平板默认 64px（spec §4.2），手动切换并持久化（spec §3.2）；
 * - <768px：Sidebar 隐藏，Header 汉堡按钮打开 220px Drawer（spec §3.2/§3.3）。
 * - 视口升到 ≥768 时 `open` 随 isMobile 收起，afterOpenChange 清理残留状态。
 */
function ShellLayout() {
  const isMobile = useMediaQuery(QUERY_MOBILE);
  const isTablet = useMediaQuery(QUERY_TABLET);
  const [storedCollapsed, setStoredCollapsed] = useState<boolean | null>(readStoredCollapsed);
  const collapsed = storedCollapsed ?? isTablet;
  const [drawerOpen, setDrawerOpen] = useState(false);

  const toggleCollapse = useCallback(() => {
    const next = !(storedCollapsed ?? isTablet);
    setStoredCollapsed(next);
    window.localStorage.setItem(SIDEBAR_COLLAPSED_KEY, String(next));
  }, [storedCollapsed, isTablet]);

  return (
    <div
      className={`${styles.shell} ${collapsed && !isMobile ? styles.shellCollapsed : ''}`.trim()}
    >
      <a className="skip-link" href="#main">
        跳转到主内容
      </a>
      {!isMobile && (
        <div className={styles.sidebarSlot}>
          <Sidebar collapsed={collapsed} onToggleCollapse={toggleCollapse} />
        </div>
      )}
      <div className={styles.body}>
        <Header navOpen={drawerOpen} onOpenNav={() => setDrawerOpen(true)} />
        <main id="main" tabIndex={-1} className={styles.main}>
          {/* 路由级错误隔离（AC-9）：单页渲染异常兜底为 ErrorState，不拖垮整个 Shell。 */}
          <PageErrorBoundary>
            <Outlet />
          </PageErrorBoundary>
        </main>
      </div>
      <Drawer
        open={isMobile && drawerOpen}
        onClose={() => setDrawerOpen(false)}
        placement="left"
        width="var(--sidebar-width)"
        closable={false}
        styles={{
          // 遮罩 rgba(15,23,42,.45)（spec §3.2）：antd mask 只收布尔/配置，颜色走 styles.mask
          mask: { backgroundColor: 'color-mix(in srgb, var(--sidebar-bg) 45%, transparent)' },
          body: { padding: 0 },
        }}
        afterOpenChange={(open) => {
          if (!open) setDrawerOpen(false);
        }}
      >
        <Sidebar collapsed={false} onNavigate={() => setDrawerOpen(false)} />
      </Drawer>
    </div>
  );
}

export default ShellLayout;
