import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import router from '@/app/router';
import AppProviders from '@/app/providers/AppProviders';
import '@/styles/tokens.css';
import '@/styles/global.css';

// main.tsx 只做组合：Provider 顺序与职责见 AppProviders（T12）。
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AppProviders router={router} />
  </StrictMode>,
);
