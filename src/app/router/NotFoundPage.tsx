import { useNavigate } from 'react-router';
import { Button } from 'antd';
import styles from './NotFoundPage.module.less';

/**
 * 404 页面（spec §1 sitemap `*` 行 / wireframes 404 页）：
 * 统一 Shell 内的未知路由兜底：提示文案 +「返回 Dashboard」按钮（返回 `/`）。
 */
function NotFoundPage() {
  const navigate = useNavigate();

  return (
    <div className={styles.notFound}>
      <h1 className={styles.code}>404</h1>
      <p className={styles.hint}>您访问的页面不存在或已被移动</p>
      <Button type="primary" onClick={() => navigate('/')}>
        返回 Dashboard
      </Button>
    </div>
  );
}

export default NotFoundPage;
