import { Suspense } from 'react';
import { Outlet } from 'react-router';
import Header from '@/app/layouts/Header';
import Sidebar from '@/app/layouts/Sidebar';
import RouteFallback from '@/app/router/RouteFallback';
import { QUERY_MOBILE, useMediaQuery } from '@/hooks/useMediaQuery';
import styles from './ShellLayout.module.less';

/**
 * 应用 Shell（spec §3.1）：
 * 固定左侧 Sidebar + sticky Header + 主内容区（水平内边距随断点 24/16/12）。
 * <768px 隐藏 Sidebar（Drawer 抽屉在折叠步骤接入）。
 */
function ShellLayout() {
  const isMobile = useMediaQuery(QUERY_MOBILE);

  return (
    <div className={styles.shell}>
      <a className="skip-link" href="#main">
        跳转到主内容
      </a>
      {!isMobile && <Sidebar />}
      <div className={styles.body}>
        <Header />
        <main id="main" tabIndex={-1} className={styles.main}>
          <Suspense fallback={<RouteFallback />}>
            <Outlet />
          </Suspense>
        </main>
      </div>
    </div>
  );
}

export default ShellLayout;
