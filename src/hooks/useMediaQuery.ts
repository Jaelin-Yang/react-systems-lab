import { useSyncExternalStore } from 'react';

/** 断点查询（spec §4.1）：平板 768–1199、移动 <768。 */
export const QUERY_TABLET = '(min-width: 768px) and (max-width: 1199px)';
export const QUERY_MOBILE = '(max-width: 767px)';
export const QUERY_DESKTOP = '(min-width: 1200px)';

/**
 * 订阅 CSS 媒体查询，匹配状态随视口变化更新（spec §4 断点响应）。
 * 用 useSyncExternalStore 直接订阅 matchMedia，无中间渲染；
 * 服务端快照固定 false（本项目为纯浏览器 Vite SPA，仅作 API 约束）。
 */
export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const list = window.matchMedia(query);
      list.addEventListener('change', onChange);
      return () => list.removeEventListener('change', onChange);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );
}
