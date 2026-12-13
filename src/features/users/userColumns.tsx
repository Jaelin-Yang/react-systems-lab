import type { ReactNode } from 'react';
import { Avatar, Button, Dropdown } from 'antd';
import type { TableProps } from 'antd';
import { DownOutlined } from '@ant-design/icons';
import StatusTag from '@/components/StatusTag/StatusTag';
import type { StatusTone } from '@/components/StatusTag/statusTone';
import type { DemoUser, UserStatus } from './placeholderData';
import { ROLE_LABELS, STATUS_LABELS } from './placeholderData';
import styles from './userColumns.module.less';

/** 创建时间排序方向（受控，antd sortOrder）。 */
export type SortOrder = 'ascend' | 'descend' | null;

/** 状态 → StatusTag 语义色（spec §2.2：正常 success / 禁用 default）。 */
export function userStatusTone(status: UserStatus): StatusTone {
  return status === 'active' ? 'success' : 'default';
}

interface UserColumnActions {
  onDetail: (user: DemoUser) => void;
  onEdit: (user: DemoUser) => void;
  onDelete: (user: DemoUser) => void;
}

interface BuildUserColumnsOptions {
  /** <768px：只保留 用户名/状态/操作，编辑与删除收进「更多」下拉（spec §4.3）。 */
  isMobile: boolean;
  /** 创建时间列受控排序（升/降/未排序）；变化经 Table onChange 上抛。 */
  sortOrder: SortOrder;
  actions: UserColumnActions;
}

type UserColumn = NonNullable<TableProps<DemoUser>['columns']>[number];

/**
 * 用户表格列（纯函数，便于单测桌面/移动两套列策略）。
 * 桌面 6 列（操作列右固定）；移动 3 列 + 「详情」直出、「编辑/删除」收进下拉。
 */
export function buildUserColumns({
  isMobile,
  sortOrder,
  actions,
}: BuildUserColumnsOptions): UserColumn[] {
  const usernameColumn: UserColumn = {
    key: 'username',
    title: '用户名',
    width: 200,
    render: (_value: unknown, user: DemoUser): ReactNode => (
      <span className={styles.usernameCell}>
        <Avatar size={28} style={{ backgroundColor: 'var(--blue-600)' }}>
          {user.username.slice(0, 1).toUpperCase()}
        </Avatar>
        <span className={styles.usernameText}>{user.username}</span>
      </span>
    ),
  };

  const statusColumn: UserColumn = {
    key: 'status',
    title: '状态',
    width: 100,
    render: (_value: unknown, user: DemoUser): ReactNode => (
      <StatusTag tone={userStatusTone(user.status)}>{STATUS_LABELS[user.status]}</StatusTag>
    ),
  };

  const actionsColumn: UserColumn = {
    key: 'actions',
    title: '操作',
    width: isMobile ? 150 : 190,
    fixed: isMobile ? undefined : 'right',
    render: (_value: unknown, user: DemoUser): ReactNode =>
      isMobile ? (
        <span className={styles.actionRow}>
          <Button type="text" size="small" onClick={() => actions.onDetail(user)}>
            详情
          </Button>
          <Dropdown
            menu={{
              items: [
                { key: 'edit', label: '编辑' },
                { key: 'delete', label: '删除' },
              ],
              onClick: ({ key }) => {
                if (key === 'edit') actions.onEdit(user);
                else actions.onDelete(user);
              },
            }}
          >
            <Button type="text" size="small" aria-label={`${user.username} 更多操作`}>
              更多
              <DownOutlined />
            </Button>
          </Dropdown>
        </span>
      ) : (
        <span className={styles.actionRow}>
          <Button type="text" size="small" onClick={() => actions.onDetail(user)}>
            详情
          </Button>
          <Button type="text" size="small" onClick={() => actions.onEdit(user)}>
            编辑
          </Button>
          <Button type="text" size="small" danger onClick={() => actions.onDelete(user)}>
            删除
          </Button>
        </span>
      ),
  };

  if (isMobile) {
    return [usernameColumn, statusColumn, actionsColumn];
  }

  return [
    usernameColumn,
    {
      key: 'email',
      title: '邮箱',
      width: 230,
      render: (_value: unknown, user: DemoUser): ReactNode => user.email,
    },
    {
      key: 'role',
      title: '角色',
      width: 90,
      render: (_value: unknown, user: DemoUser): ReactNode => ROLE_LABELS[user.role],
    },
    statusColumn,
    {
      key: 'createdAt',
      title: '创建时间',
      width: 170,
      sorter: (a: DemoUser, b: DemoUser) => a.createdAt.localeCompare(b.createdAt),
      sortOrder,
      render: (_value: unknown, user: DemoUser): ReactNode => (
        <span className={styles.time}>{user.createdAt}</span>
      ),
    },
    actionsColumn,
  ];
}
