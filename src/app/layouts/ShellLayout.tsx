import { useCallback, useState } from 'react';
import { Outlet } from 'react-router';
import { Drawer } from 'antd';
import Header from '@/app/layouts/Header';
import Sidebar from '@/app/layouts/Sidebar';
import PageErrorBoundary from '@/components/PageErrorBoundary/PageErrorBoundary';
import { QUERY_MOBILE, QUERY_TABLET, useMediaQuery } from '@/hooks/useMediaQuery';
import { usePrefsStore } from '@/stores/prefsStore';
import styles from './ShellLayout.module.less';

/**
 * 应用 Shell（spec §3.1）：
 * 固定左侧 Sidebar + sticky Header + 主内容区（水平内边距随断点 24/16/12）。
 * - 折叠：桌面默认展开、平板默认 64px（spec §4.2），手动切换经 prefsStore
 *   持久化（T14：三个 legacy 存储键的读写收敛在 store，Shell 只消费
 *   sidebarCollapsed，未设置（null）回落断点默认）；
 * - <768px：Sidebar 隐藏，Header 汉堡按钮打开 220px Drawer（spec §3.2/§3.3）。
 * - 视口升到 ≥768 时 `open` 随 isMobile 收起，afterOpenChange 清理残留状态。
 */
function ShellLayout() {
  const isMobile = useMediaQuery(QUERY_MOBILE);
  const isTablet = useMediaQuery(QUERY_TABLET);
  const sidebarCollapsed = usePrefsStore((s) => s.sidebarCollapsed);
  const setSidebarCollapsed = usePrefsStore((s) => s.setSidebarCollapsed);
  const collapsed = sidebarCollapsed ?? isTablet;
  const [drawerOpen, setDrawerOpen] = useState(false);

  const toggleCollapse = useCallback(() => {
    setSidebarCollapsed(!(sidebarCollapsed ?? isTablet));
  }, [sidebarCollapsed, isTablet, setSidebarCollapsed]);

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
