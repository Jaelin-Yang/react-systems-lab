import { Avatar } from 'antd';
import styles from './Header.module.less';

/**
 * 顶部 Header（spec §3.3）：64px 白底 sticky，无阴影仅 1px 下边框（global.css 约定）。
 * 左侧汉堡按钮（<768px）与用户下拉在后续步骤接入；桌面左侧留空。
 */
function Header() {
  return (
    <header className={styles.header}>
      <div className={styles.left}>{/* 汉堡按钮（<768px）在 Drawer 步骤接入 */}</div>
      <div className={styles.user}>
        <Avatar size={32} className={styles.avatar}>
          J
        </Avatar>
        <span className={styles.userName}>Jalen</span>
      </div>
    </header>
  );
}

export default Header;
