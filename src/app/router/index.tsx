import { lazy, Suspense, type ComponentType } from 'react';
import { createBrowserRouter, type RouteObject } from 'react-router';
import ShellLayout from '@/app/layouts/ShellLayout';
import RouteFallback from '@/app/router/RouteFallback';

/**
 * 路由骨架（UI-02 / T05）：
 * - 5 条一级路由 + 404 共用 Shell 布局（Sidebar/Header/Outlet）；
 * - 均为 React.lazy 分包（T21 在此之上完善代码分割）；
 * - `/tokens` 为 UI-01 Token 样式展示页（开发预览入口，独立于应用 Shell）。
 */
function lazyPage(loader: () => Promise<{ default: ComponentType }>) {
  const Page = lazy(loader);
  return (
    <Suspense fallback={<RouteFallback />}>
      <Page />
    </Suspense>
  );
}

// T31 裁定 2a：部署于 GitHub Pages 子路径 /react-systems-lab/，basename 取
// BASE_URL（构建时随 vite base 注入；dev 为 '/'，行为不变）。去尾斜杠以符合
// react-router basename 约定，根路径退化为 '/'。
const basename = (import.meta.env.BASE_URL ?? '/').replace(/\/$/, '') || '/';

const router: ReturnType<typeof createBrowserRouter> = createBrowserRouter(
  [
    {
      element: <ShellLayout />,
      children: [
        { path: '/', element: lazyPage(() => import('@/features/dashboard/DashboardPage')) },
        { path: '/users', element: lazyPage(() => import('@/features/users/UsersPage')) },
        { path: '/products', element: lazyPage(() => import('@/features/products/ProductsPage')) },
        {
          path: '/playground',
          element: lazyPage(() => import('@/features/playground/PlaygroundPage')),
        },
        { path: '/settings', element: lazyPage(() => import('@/features/settings/SettingsPage')) },
        { path: '*', element: lazyPage(() => import('@/app/router/NotFoundPage')) },
      ],
    },
    { path: '/tokens', element: lazyPage(() => import('@/App')) },
  ] satisfies RouteObject[],
  { basename },
);

export default router;
