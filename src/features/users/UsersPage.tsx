import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { message } from 'antd';
import ConfirmDialog from '@/components/ConfirmDialog/ConfirmDialog';
import DetailDrawer from '@/components/DetailDrawer/DetailDrawer';
import type { DetailItem } from '@/components/DetailDrawer/DetailDrawer';
import StatusTag from '@/components/StatusTag/StatusTag';
import UserFormModal from './UserFormModal';
import type { UserFormValues } from './UserFormModal';
import UsersView from './UsersView';
import {
  DEMO_SAVE_FAIL_PREFIX,
  DEMO_STATES,
  DEMO_USERS,
  ROLE_LABELS,
  STATUS_LABELS,
} from './placeholderData';
import type { DemoUser, UserRole, UserStatus } from './placeholderData';
import { userStatusTone } from './userColumns';
import type { SortOrder } from './userColumns';

/** 首屏骨架时长（演示首拉；spec §5.3：>300ms 才上 Loading）。 */
const INITIAL_LOAD_MS = 400;
/** 搜索防抖（输入停顿 300ms 后自动生效）。 */
const SEARCH_DEBOUNCE_MS = 300;
/** 保存/删除模拟耗时（演示）。 */
const MUTATION_MS = 800;
const PAGE_SIZE = 10;

interface ModalState {
  open: boolean;
  user: DemoUser | null;
  submitting: boolean;
  error: string | null;
}

interface ConfirmState {
  open: boolean;
  user: DemoUser | null;
  submitting: boolean;
  error: string | null;
}

const CLOSED_MODAL: ModalState = { open: false, user: null, submitting: false, error: null };
const CLOSED_CONFIRM: ConfirmState = { open: false, user: null, submitting: false, error: null };

/**
 * 用户管理页面容器（UI-05）：首屏骨架 → 就绪；搜索防抖 + 角色/状态筛选 +
 * 分页 + 创建时间排序；新增/编辑表单弹窗、详情抽屉、删除二次确认；
 * 数据为页面级演示数据 placeholderData.ts（非 mock 文件，AC-6）。
 */
function UsersPage() {
  const [status, setStatus] = useState<'loading' | 'ready'>('loading');
  const [announcement, setAnnouncement] = useState('');
  const [listError, setListError] = useState<string | null>(
    DEMO_STATES.list === 'error' ? 'GET /api/users → 500（演示错误）' : null,
  );

  const [users, setUsers] = useState<DemoUser[]>(DEMO_USERS);
  const [keywordInput, setKeywordInput] = useState('');
  const [keyword, setKeyword] = useState('');
  const [roleFilter, setRoleFilter] = useState<UserRole | undefined>(undefined);
  const [statusFilter, setStatusFilter] = useState<UserStatus | undefined>(undefined);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(PAGE_SIZE);
  const [sortOrder, setSortOrder] = useState<SortOrder>(null);

  const [modal, setModal] = useState<ModalState>(CLOSED_MODAL);
  const [drawerUser, setDrawerUser] = useState<DemoUser | null>(null);
  const [confirm, setConfirm] = useState<ConfirmState>(CLOSED_CONFIRM);

  // 保存/删除模拟定时器句柄：重入先清旧定时器，卸载统一清理（防 setState on unmounted）。
  const saveTimerRef = useRef<number | null>(null);
  const deleteTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => setStatus('ready'), INITIAL_LOAD_MS);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    return () => {
      if (saveTimerRef.current !== null) window.clearTimeout(saveTimerRef.current);
      if (deleteTimerRef.current !== null) window.clearTimeout(deleteTimerRef.current);
    };
  }, []);

  // 防抖生效时同步回第 1 页（setPage 在 setTimeout 回调内，非 effect 同步 setState）。
  useEffect(() => {
    const timer = setTimeout(() => {
      setKeyword(keywordInput);
      setPage(1);
    }, SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [keywordInput]);

  const filtered = useMemo(() => {
    const needle = keyword.trim().toLowerCase();
    return users.filter((user) => {
      const matchesKeyword =
        needle === '' ||
        user.username.toLowerCase().includes(needle) ||
        user.email.toLowerCase().includes(needle);
      const matchesRole = roleFilter === undefined || user.role === roleFilter;
      const matchesStatus = statusFilter === undefined || user.status === statusFilter;
      return matchesKeyword && matchesRole && matchesStatus;
    });
  }, [users, keyword, roleFilter, statusFilter]);

  const sorted = useMemo(() => {
    if (sortOrder === 'ascend') {
      return [...filtered].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    }
    if (sortOrder === 'descend') {
      return [...filtered].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    }
    return filtered;
  }, [filtered, sortOrder]);

  const total = sorted.length;
  const effectivePage = Math.min(page, Math.max(1, Math.ceil(total / pageSize)));
  const pageUsers = sorted.slice((effectivePage - 1) * pageSize, effectivePage * pageSize);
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

  const handleEdit = useCallback((user: DemoUser) => {
    setDrawerUser(null);
    setModal({ open: true, user, submitting: false, error: null });
  }, []);

  const handleSave = useCallback(
    (values: UserFormValues) => {
      setModal((prev) => ({ ...prev, submitting: true, error: null }));
      if (saveTimerRef.current !== null) window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = window.setTimeout(() => {
        saveTimerRef.current = null;
        const username = values.username.trim();
        if (username.startsWith(DEMO_SAVE_FAIL_PREFIX)) {
          setModal((prev) => ({
            ...prev,
            submitting: false,
            error: '保存失败：服务端校验未通过（演示），请调整后重试。',
          }));
          return;
        }
        const statusValue: UserStatus = values.status ? 'active' : 'disabled';
        setUsers((prev) => {
          const editing = modal.user;
          if (editing) {
            return prev.map((item) =>
              item.id === editing.id
                ? {
                    ...item,
                    username,
                    email: values.email.trim(),
                    role: values.role,
                    status: statusValue,
                    note: values.note,
                  }
                : item,
            );
          }
          // 取现有最大序号 + 1，避免删除后按 length 生成重复 rowKey。
          const maxId = prev.reduce((max, item) => {
            const numeric = Number(item.id.replace(/^u-/, ''));
            return Number.isNaN(numeric) ? max : Math.max(max, numeric);
          }, 0);
          const nextId = `u-${String(maxId + 1).padStart(2, '0')}`;
          const now = new Date();
          const pad = (n: number): string => String(n).padStart(2, '0');
          const createdAt = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}`;
          return [
            ...prev,
            {
              id: nextId,
              username,
              email: values.email.trim(),
              role: values.role,
              status: statusValue,
              note: values.note,
              createdAt,
            },
          ];
        });
        setModal(CLOSED_MODAL);
        setAnnouncement('用户列表已更新');
        message.success(modal.user ? '用户已保存' : '用户已创建');
      }, MUTATION_MS);
    },
    [modal.user],
  );

  const handleDeleteRequest = useCallback((user: DemoUser) => {
    setConfirm({ open: true, user, submitting: false, error: null });
  }, []);

  const handleConfirmDelete = useCallback(() => {
    const target = confirm.user;
    if (!target) return;
    setConfirm((prev) => ({ ...prev, submitting: true, error: null }));
    if (deleteTimerRef.current !== null) window.clearTimeout(deleteTimerRef.current);
    deleteTimerRef.current = window.setTimeout(() => {
      deleteTimerRef.current = null;
      setUsers((prev) => prev.filter((item) => item.id !== target.id));
      // 删除的是当前筛选可见行 ⇒ 过滤后总数减 1；若删掉了最后一页唯一一行，
      // 把 page 同步夹回真实末页（effectivePage 只在渲染期 clamp，不同步状态
      // 会让分页高亮停在不存在的页码）。
      const nextTotal = Math.max(0, total - 1);
      const maxPage = Math.max(1, Math.ceil(nextTotal / pageSize));
      if (page > maxPage) setPage(maxPage);
      setConfirm(CLOSED_CONFIRM);
      setAnnouncement('用户已删除');
      message.success('用户已删除');
    }, MUTATION_MS);
  }, [confirm.user, total, page, pageSize]);

  const handleRetryList = useCallback(() => {
    setListError(null);
    setAnnouncement('用户列表已重新加载');
  }, []);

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
        users={pageUsers}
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
        existingUsernames={users.map((user) => user.username)}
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
