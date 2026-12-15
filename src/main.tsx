import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { ConfigProvider } from 'antd';
import { RouterProvider } from 'react-router';
import router from '@/app/router';
import { antdTheme } from '@/theme/antdTheme';
import '@/styles/tokens.css';
import '@/styles/global.css';

// dev 专属：启动 MSW Mock（生产构建不含此分支；VITE_ENABLE_MSW=false 可关闭）
if (import.meta.env.DEV) {
  void import('./mocks/start').then(({ startMock }) => startMock());
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ConfigProvider theme={antdTheme}>
      <RouterProvider router={router} />
    </ConfigProvider>
  </StrictMode>,
);
