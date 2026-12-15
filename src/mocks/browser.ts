import { setupWorker } from 'msw/browser';
import { handlers } from './handlers';

/** 浏览器 Mock Service Worker 实例，仅由 startMock() 在 dev 下启动。 */
export const worker = setupWorker(...handlers);
