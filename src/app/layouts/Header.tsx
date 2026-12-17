import { useState } from 'react';
import { useNavigate } from 'react-router';
import { Avatar, Dropdown, Modal } from 'antd';
import type { MenuProps } from 'antd';
import { DownOutlined, InfoCircleOutlined, MenuOutlined, SettingOutlined } from '@ant-design/icons';
import styles from './Header.module.less';

interface HeaderProps {
  /** 抽屉是否打开（汉堡按钮 aria-expanded）。 */
  navOpen: boolean;
  onOpenNav: () => void;
}

/** 顶部 Header（spec §3.3）：64px 白底 sticky，无阴影仅 1px 下边框（global.css 约定）。 */
function Header({ navOpen, onOpenNav }: HeaderProps) {
  const navigate = useNavigate();
  const [aboutOpen, setAboutOpen] = useState(false);

  const menuItems: MenuProps['items'] = [
    { key: 'settings', icon: <SettingOutlined />, label: '系统设置' },
    { key: 'about', icon: <InfoCircleOutlined />, label: '关于 React Systems Lab' },
  ];

  const onMenuClick: MenuProps['onClick'] = ({ key }) => {
    if (key === 'settings') navigate('/settings');
    if (key === 'about') setAboutOpen(true);
  };

  return (
    <header className={styles.header}>
      <div className={styles.left}>
        <button
          type="button"
          className={styles.hamburger}
          aria-label="打开导航"
          aria-expanded={navOpen}
          onClick={onOpenNav}
        >
          <MenuOutlined aria-hidden="true" />
        </button>
      </div>
      <Dropdown menu={{ items: menuItems, onClick: onMenuClick }} trigger={['click']}>
        <button type="button" className={styles.userButton} aria-label="用户菜单">
          <Avatar
            size={32}
            className={styles.avatar}
            src="https://avatars.githubusercontent.com/u/95004639?v=4"
          >
            J
          </Avatar>
          <span className={styles.userName}>Jalen</span>
          <DownOutlined className={styles.userArrow} aria-hidden="true" />
        </button>
      </Dropdown>
      <Modal
        open={aboutOpen}
        title="关于 React Systems Lab"
        footer={null}
        onCancel={() => setAboutOpen(false)}
      >
        <p>React 工程化实践项目（T00–T33），当前版本 v0.4.0。</p>
        <p>
          仓库：
          <a
            href="https://github.com/Jaelin-Yang/react-systems-lab"
            target="_blank"
            rel="noreferrer"
          >
            Jaelin-Yang/react-systems-lab
          </a>
        </p>
      </Modal>
    </header>
  );
}

export default Header;
