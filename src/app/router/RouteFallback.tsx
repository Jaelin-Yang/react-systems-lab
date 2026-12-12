import { Spin } from 'antd';
import styles from './RouteFallback.module.less';

/**
 * 路由级懒加载的加载兜底（T05「为页面路由预留懒加载能力」）。
 * 页面级 lazy 分包加载期间显示局部 Spin，不做整页遮罩。
 */
function RouteFallback() {
  return (
    <div className={styles.fallback} role="status" aria-label="页面加载中">
      <Spin />
    </div>
  );
}

export default RouteFallback;
