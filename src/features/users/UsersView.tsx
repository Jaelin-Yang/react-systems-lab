import { useMemo } from 'react';
import { Button, Card, Input, Select, Table } from 'antd';
import EmptyState from '@/components/EmptyState/EmptyState';
import ErrorState from '@/components/ErrorState/ErrorState';
import FilterToolbar from '@/components/FilterToolbar/FilterToolbar';
import PageHeader from '@/components/PageHeader/PageHeader';
import { QUERY_MOBILE, useMediaQuery } from '@/hooks/useMediaQuery';
import UsersSkeleton from './UsersSkeleton';
import { buildUserColumns } from './userColumns';
import type { SortOrder } from './userColumns';
import { ROLE_OPTIONS, STATUS_OPTIONS } from './placeholderData';
import type { DemoUser, UserRole, UserStatus } from './placeholderData';
import styles from './UsersView.module.less';

interface UsersViewProps {
  status: 'loading' | 'ready';
  /** 列表变更播报（aria-live="polite"，spec §6）。 */
  announcement: string;
  /** 列表接口失败（演示开关，替换为请求错误态）。 */
  listError: string | null;
  keyword: string;
  onKeywordChange: (value: string) => void;
  roleFilter: UserRole | undefined;
  onRoleFilterChange: (value: UserRole | undefined) => void;
  statusFilter: UserStatus | undefined;
  onStatusFilterChange: (value: UserStatus | undefined) => void;
  onSearch: () => void;
  onReset: () => void;
  /** 当前筛选命中总数（工具条「共 N 条」）。 */
  total: number;
  /** 当前页数据。 */
  users: DemoUser[];
  page: number;
  pageSize: number;
  sortOrder: SortOrder;
  onSorterChange: (order: SortOrder) => void;
  onPageChange: (page: number, pageSize: number) => void;
  /** 是否带筛选条件（决定空态文案：无匹配 vs 暂无用户）。 */
  hasFilters: boolean;
  onClearFilters: () => void;
  onCreate: () => void;
  onDetail: (user: DemoUser) => void;
  onEdit: (user: DemoUser) => void;
  onDelete: (user: DemoUser) => void;
  onRetryList: () => void;
}

/**
 * 用户管理展示层（线框 UI-05）：PageHeader（新增用户）→ 筛选工具条 →
 * 表格卡（骨架 / 错误 / 表格+空态）。移动列策略由 buildUserColumns 收敛；
 * 状态分支均可被 SSR 测试直接渲染，容器逻辑见 UsersPage。
 */
function UsersView({
  status,
  announcement,
  listError,
  keyword,
  onKeywordChange,
  roleFilter,
  onRoleFilterChange,
  statusFilter,
  onStatusFilterChange,
  onSearch,
  onReset,
  total,
  users,
  page,
  pageSize,
  sortOrder,
  onSorterChange,
  onPageChange,
  hasFilters,
  onClearFilters,
  onCreate,
  onDetail,
  onEdit,
  onDelete,
  onRetryList,
}: UsersViewProps) {
  const isMobile = useMediaQuery(QUERY_MOBILE);

  // 列构造按 isMobile/排序/操作列引用缓存：避免每次渲染重建列数组导致 Table 重挂。
  const actions = useMemo(() => ({ onDetail, onEdit, onDelete }), [onDetail, onEdit, onDelete]);
  const columns = useMemo(
    () => buildUserColumns({ isMobile, sortOrder, actions }),
    [isMobile, sortOrder, actions],
  );

  const emptyText = hasFilters ? (
    <EmptyState
      title="无匹配用户"
      reason="当前筛选条件下没有用户，可清除条件后重新查看。"
      action={<Button onClick={onClearFilters}>清除筛选</Button>}
    />
  ) : (
    <EmptyState
      title="暂无用户"
      reason="系统中还没有任何用户，可先创建第一个用户账号。"
      action={
        <Button type="primary" onClick={onCreate}>
          新建用户
        </Button>
      }
    />
  );

  return (
    <>
      <PageHeader
        title="用户管理"
        description="管理系统用户账号与权限状态"
        actions={
          <Button type="primary" onClick={onCreate}>
            新增用户
          </Button>
        }
      />
      <p className={styles.srOnly} aria-live="polite">
        {announcement}
      </p>

      <FilterToolbar onSearch={onSearch} onReset={onReset} total={total}>
        <Input
          className={styles.control}
          allowClear
          placeholder="搜索用户名/邮箱"
          aria-label="搜索用户名或邮箱"
          value={keyword}
          onChange={(event) => onKeywordChange(event.target.value)}
          onPressEnter={onSearch}
        />
        <Select
          className={styles.controlSelect}
          allowClear
          placeholder="角色"
          aria-label="按角色筛选"
          value={roleFilter}
          onChange={(value) => onRoleFilterChange(value as UserRole | undefined)}
          options={ROLE_OPTIONS}
        />
        <Select
          className={styles.controlSelect}
          allowClear
          placeholder="状态"
          aria-label="按状态筛选"
          value={statusFilter}
          onChange={(value) => onStatusFilterChange(value as UserStatus | undefined)}
          options={STATUS_OPTIONS}
        />
      </FilterToolbar>

      <Card className={styles.tableCard}>
        {status === 'loading' ? (
          <UsersSkeleton isMobile={isMobile} />
        ) : listError ? (
          <ErrorState title="用户列表加载失败" detail={listError} onRetry={onRetryList} />
        ) : (
          <Table<DemoUser>
            rowKey="id"
            columns={columns}
            dataSource={users}
            scroll={{ x: true }}
            locale={{ emptyText }}
            onChange={(_pagination, _filters, sorter) => {
              const single = Array.isArray(sorter) ? sorter[0] : sorter;
              onSorterChange(single?.order ?? null);
            }}
            pagination={{
              current: page,
              pageSize,
              total,
              pageSizeOptions: ['10', '20', '50'],
              showSizeChanger: !isMobile,
              onChange: onPageChange,
            }}
          />
        )}
      </Card>
    </>
  );
}

export default UsersView;
