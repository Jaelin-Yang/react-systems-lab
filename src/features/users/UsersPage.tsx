import { useCallback, useEffect, useMemo, useState } from 'react';
import { message } from 'antd';
import ConfirmDialog from '@/components/ConfirmDialog/ConfirmDialog';
import DetailDrawer from '@/components/DetailDrawer/DetailDrawer';
import type { DetailItem } from '@/components/DetailDrawer/DetailDrawer';
import StatusTag from '@/components/StatusTag/StatusTag';
import type { User, UserRole, UserStatus, UserListParams } from '@/api/users';
import UserFormModal from './UserFormModal';
import type { UserFormValues } from './UserFormModal';
import UsersView from './UsersView';
import { ROLE_LABELS, STATUS_LABELS } from './userLabels';
import {
  useAllUsernamesQuery,
  useCreateUser,
  useDeleteUser,
  useUpdateUser,
  useUsersQuery,
} from './hooks/queries';
import { userStatusTone } from './userColumns';
import type { SortOrder } from './userColumns';

/** 搜索防抖（输入停顿 300ms 后自动生效）。 */
const SEARCH_DEBOUNCE_MS = 300;
const PAGE_SIZE = 10;

interface ModalState {
  open: boolean;
  user: User | null;
  submitting: boolean;
  error: string | null;
}

interface ConfirmState {
  open: boolean;
  user: User | null;
  submitting: boolean;
  error: string | null;
}

const CLOSED_MODAL: ModalState = { open: false, user: null, submitting: false, error: null };
const CLOSED_CONFIRM: ConfirmState = { open: false, user: null, submitting: false, error: null };

/**
 * 用户管理页面容器（UI-05 / T18）：列表数据链 = service → MSW HTTP → Query
 * （AC-3：搜索/筛选/排序/分页参数整体进 Query Key，增删改前缀失效重拉）；
 * 搜索防抖 + 角色/状态筛选 + 分页 + 创建时间排序；新增/编辑表单弹窗、
 * 详情抽屉、删除二次确认 —— 交互与迁移前一致，仅数据来源换为 HTTP。
 */
function UsersPage() {
  const [announcement, setAnnouncement] = useState('');
  const [keywordInput, setKeywordInput] = useState('');
  const [keyword, setKeyword] = useState('');
  const [roleFilter, setRoleFilter] = useState<UserRole | undefined>(undefined);
  const [statusFilter, setStatusFilter] = useState<UserStatus | undefined>(undefined);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(PAGE_SIZE);
  const [sortOrder, setSortOrder] = useState<SortOrder>(null);

  const [modal, setModal] = useState<ModalState>(CLOSED_MODAL);
  const [drawerUser, setDrawerUser] = useState<User | null>(null);
  const [confirm, setConfirm] = useState<ConfirmState>(CLOSED_CONFIRM);

  // 防抖生效时同步回第 1 页（setPage 在 setTimeout 回调内，非 effect 同步 setState）。
  // 等值守卫（BETE-28 QA Bug①）：挂载/StrictMode 重挂载的首跑 keyword 未变化，
  // 不得重置页码 —— 否则首载 300ms 窗口内的分页点击会被遗留定时器踩回第 1 页。
  useEffect(() => {
    const timer = setTimeout(() => {
      if (keyword !== keywordInput) {
        setKeyword(keywordInput);
        setPage(1);
      }
    }, SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [keywordInput, keyword]);

  // 列表参数整体进 Query Key：任一参数变化 = 新缓存条目，互不串写（AC-3）。
  const listParams = useMemo<UserListParams>(
    () => ({
      q: keyword.trim() !== '' ? keyword.trim() : undefined,
      role: roleFilter,
      status: statusFilter,
      sortOrder: sortOrder ?? undefined,
      page,
      pageSize,
    }),
    [keyword, roleFilter, statusFilter, sortOrder, page, pageSize],
  );

  const listQuery = useUsersQuery(listParams);
  // BETE-29 AC-1：弹窗打开时拉全量用户名做跨页重名预检（当前页 users 只含本页）。
  const allUsersQuery = useAllUsernamesQuery(modal.open);
  const { mutate: createMutate } = useCreateUser();
  const { mutate: updateMutate } = useUpdateUser();
  const { mutate: deleteMutate } = useDeleteUser();
  const { refetch: refetchList } = listQuery;

  const users = listQuery.data?.items ?? [];
  const total = listQuery.data?.total ?? 0;
  const status = listQuery.isPending ? 'loading' : 'ready';
  const listError = listQuery.isError ? `GET /api/users → ${listQuery.error.message}` : null;
  // 全量未到位（首开加载中/请求失败）→ 回退当前页集合，服务端 400 兜底仍在。
  const existingUsernames = (allUsersQuery.data?.items ?? users).map((user) => user.username);

  // 展示层页码夹取：数据未到位或删除末页行后，高亮不超过真实末页。
  const effectivePage = Math.min(page, Math.max(1, Math.ceil(total / pageSize)));
  const hasFilters =
    keyword.trim() !== '' || roleFilter !== undefined || statusFilter !== undefined;

  const handleSearch = useCallback(() => {
    setKeyword(keywordInput);
    setPage(1);
  }, [keywordInput]);

  const handleRoleFilterChange = useCallback((value: UserRole | undefined) => {
    setRoleFilter(value);
    setPage(1);
  }, []);

  const handleStatusFilterChange = useCallback((value: UserStatus | undefined) => {
    setStatusFilter(value);
    setPage(1);
  }, []);

  const handleReset = useCallback(() => {
    setKeywordInput('');
    setKeyword('');
    setRoleFilter(undefined);
    setStatusFilter(undefined);
    setPage(1);
  }, []);

  const handlePageChange = useCallback(
    (nextPage: number, nextSize: number) => {
      setPage(nextPage);
      if (nextSize !== pageSize) {
        setPageSize(nextSize);
        setPage(1);
      }
    },
    [pageSize],
  );

  const handleCreate = useCallback(() => {
    setDrawerUser(null);
    setModal({ open: true, user: null, submitting: false, error: null });
  }, []);

  const handleEdit = useCallback((user: User) => {
    setDrawerUser(null);
    setModal({ open: true, user, submitting: false, error: null });
  }, []);

  const handleSave = useCallback(
    (values: UserFormValues) => {
      const editing = modal.user;
      setModal((prev) => ({ ...prev, submitting: true, error: null }));
      const statusValue: UserStatus = values.status ? 'active' : 'disabled';
      const payload = {
        username: values.username.trim(),
        email: values.email.trim(),
        role: values.role,
        status: statusValue,
        note: values.note,
      };
      const succeed = () => {
        setModal(CLOSED_MODAL);
        setAnnouncement('用户列表已更新');
        message.success(editing ? '用户已保存' : '用户已创建');
      };
      const fail = (error: Error) => {
        // 服务端 400（fail 前缀 / 重复用户名）→ 表单内 role=alert，输入保留。
        setModal((prev) => ({ ...prev, submitting: false, error: error.message }));
      };
      if (editing) {
        updateMutate({ id: editing.id, patch: payload }, { onSuccess: succeed, onError: fail });
      } else {
        createMutate(payload, { onSuccess: succeed, onError: fail });
      }
    },
    [modal.user, createMutate, updateMutate],
  );

  const handleDeleteRequest = useCallback((user: User) => {
    setConfirm({ open: true, user, submitting: false, error: null });
  }, []);

  const handleConfirmDelete = useCallback(() => {
    const target = confirm.user;
    if (!target) return;
    setConfirm((prev) => ({ ...prev, submitting: true, error: null }));
    deleteMutate(target.id, {
      onSuccess: () => {
        // 删除的是当前筛选可见行 ⇒ 过滤后总数减 1；若删掉了最后一页唯一一行，
        // 把 page 同步夹回真实末页（effectivePage 只在渲染期 clamp，不同步状态
        // 会让分页高亮停在不存在的页码）。
        const nextTotal = Math.max(0, total - 1);
        const maxPage = Math.max(1, Math.ceil(nextTotal / pageSize));
        if (page > maxPage) setPage(maxPage);
        setConfirm(CLOSED_CONFIRM);
        setAnnouncement('用户已删除');
        message.success('用户已删除');
      },
      onError: (error: Error) => {
        setConfirm((prev) => ({ ...prev, submitting: false, error: error.message }));
      },
    });
  }, [confirm.user, deleteMutate, total, page, pageSize]);

  const handleRetryList = useCallback(() => {
    void refetchList();
    setAnnouncement('用户列表已重新加载');
  }, [refetchList]);

  const drawerItems: DetailItem[] = drawerUser
    ? [
        { label: '用户名', value: drawerUser.username },
        { label: '邮箱', value: drawerUser.email },
        { label: '角色', value: ROLE_LABELS[drawerUser.role] },
        {
          label: '状态',
          value: (
            <StatusTag tone={userStatusTone(drawerUser.status)}>
              {STATUS_LABELS[drawerUser.status]}
            </StatusTag>
          ),
        },
        { label: '创建时间', value: drawerUser.createdAt },
        { label: '备注', value: drawerUser.note || '—' },
      ]
    : [];

  return (
    <>
      <UsersView
        status={status}
        announcement={announcement}
        listError={listError}
        keyword={keywordInput}
        onKeywordChange={setKeywordInput}
        roleFilter={roleFilter}
        onRoleFilterChange={handleRoleFilterChange}
        statusFilter={statusFilter}
        onStatusFilterChange={handleStatusFilterChange}
        onSearch={handleSearch}
        onReset={handleReset}
        total={total}
        users={users}
        page={effectivePage}
        pageSize={pageSize}
        sortOrder={sortOrder}
        onSorterChange={setSortOrder}
        onPageChange={handlePageChange}
        hasFilters={hasFilters}
        onClearFilters={handleReset}
        onCreate={handleCreate}
        onDetail={setDrawerUser}
        onEdit={handleEdit}
        onDelete={handleDeleteRequest}
        onRetryList={handleRetryList}
      />

      <UserFormModal
        open={modal.open}
        user={modal.user}
        existingUsernames={existingUsernames}
        submitting={modal.submitting}
        error={modal.error}
        onSubmit={handleSave}
        onCancel={() => setModal(CLOSED_MODAL)}
      />

      <DetailDrawer
        open={drawerUser !== null}
        title={drawerUser?.username ?? ''}
        status={
          drawerUser ? (
            <StatusTag tone={userStatusTone(drawerUser.status)}>
              {STATUS_LABELS[drawerUser.status]}
            </StatusTag>
          ) : undefined
        }
        items={drawerItems}
        onClose={() => setDrawerUser(null)}
        onEdit={drawerUser ? () => handleEdit(drawerUser) : undefined}
      />

      <ConfirmDialog
        open={confirm.open}
        title={`删除用户 ${confirm.user?.username ?? ''}？`}
        description="删除后该账号将立即停用且不可恢复，确定继续吗？"
        confirmText="删除"
        danger
        submitting={confirm.submitting}
        error={confirm.error}
        onConfirm={handleConfirmDelete}
        onCancel={() => setConfirm(CLOSED_CONFIRM)}
      />
    </>
  );
}

export default UsersPage;
