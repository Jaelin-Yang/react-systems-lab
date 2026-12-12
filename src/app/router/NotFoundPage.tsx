import { useNavigate } from 'react-router';
import { Button } from 'antd';
import styles from './NotFoundPage.module.less';

/**
 * 404 页面（spec §1 sitemap `*` 行）：
 * 未知路由兜底，提供「返回 Dashboard」入口。正式视觉随 UI-02 PageHeader 步骤完善。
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
