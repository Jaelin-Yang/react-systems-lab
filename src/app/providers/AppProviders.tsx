import { QueryClientProvider } from '@tanstack/react-query';
import { ConfigProvider } from 'antd';
import { RouterProvider } from 'react-router';
import type { DataRouter } from 'react-router';
import { appQueryClient } from '@/api/queryClient';
import { antdTheme } from '@/theme/antdTheme';
import { initDevMsw } from './initMsw';
import StartupErrorBoundary from './StartupErrorBoundary';

// dev 专属：启动 MSW Mock（与迁移前 main.tsx 同时机 —— 模块求值即发起、渲染前 fire-and-forget）。
initDevMsw();

interface AppProvidersProps {
  /** 应用路由实例（src/app/router），由 main.tsx 组合传入。 */
  router: DataRouter;
}

/**
 * 应用 Provider 组合（T12 / AC-1）。顺序与职责（外 → 内）：
 *
 * 1. ConfigProvider —— antd 主题/locale 的唯一来源；放最外层，
 *    连启动失败兜底页也拿到一致主题；
 * 2. QueryClientProvider —— TanStack Query 缓存策略单例；
 *    服务端数据只进这里，不进 Zustand（CLAUDE.md 规则 13）；
 * 3. StartupErrorBoundary —— 启动期渲染异常 → 「应用启动失败」清晰报错，不白屏；
 * 4. RouterProvider —— 路由树；页面级错误边界（PageErrorBoundary）在其内部按路由隔离。
 *
 * main.tsx 只做 StrictMode + 本组件的组合，不堆业务逻辑。
 */
function AppProviders({ router }: AppProvidersProps) {
  return (
    <ConfigProvider theme={antdTheme}>
      <QueryClientProvider client={appQueryClient}>
        <StartupErrorBoundary>
          <RouterProvider router={router} />
        </StartupErrorBoundary>
      </QueryClientProvider>
    </ConfigProvider>
  );
}

export default AppProviders;
