/**
 * BETE-23 / UI-05：用户管理页面（容器 + 列策略 + 弹窗/抽屉/确认）。
 *  - AC-2：列表信息层级、筛选/分页/表单/删除交互、窄屏列策略、表单错误定位；
 *  - 状态分支：首屏骨架 / 列表错误 / 筛选空态 / 无数据空态；
 *  - 弹窗：必填标记、编辑回填、提交中禁用、失败保留输入（role=alert）；
 *  - AC-6（T18）：placeholderData 已删除、页面走 Query hooks、features 零 import mock。
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { URL } from 'node:url';
import { createElement } from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import { renderToString } from '../helpers/render.mjs';
import { createQueryClient } from '@/api/queryClient';
import UsersPage from '@/features/users/UsersPage';
import UsersView from '@/features/users/UsersView';
import UserFormModal from '@/features/users/UserFormModal';
import DetailDrawer from '@/components/DetailDrawer/DetailDrawer';
import ConfirmDialog from '@/components/ConfirmDialog/ConfirmDialog';
import { buildUserColumns } from '@/features/users/userColumns';
import { usersSeed } from '@/mocks/data/users';

function countH1(html) {
  return (html.match(/<h1[\s>]/g) ?? []).length;
}

function noop() {}

const ACTIONS = { onDetail: noop, onEdit: noop, onDelete: noop };

const READY_PROPS = {
  status: 'ready',
  announcement: '',
  listError: null,
  keyword: '',
  onKeywordChange: noop,
  roleFilter: undefined,
  onRoleFilterChange: noop,
  statusFilter: undefined,
  onStatusFilterChange: noop,
  onSearch: noop,
  onReset: noop,
  total: 12,
  users: usersSeed.slice(0, 10),
  page: 1,
  pageSize: 10,
  sortOrder: null,
  onSorterChange: noop,
  onPageChange: noop,
  hasFilters: false,
  onClearFilters: noop,
  onCreate: noop,
  onDetail: noop,
  onEdit: noop,
  onDelete: noop,
  onRetryList: noop,
};

function renderView(overrides = {}) {
  return renderToString(createElement(UsersView, { ...READY_PROPS, ...overrides }));
}

test('AC-2: 就绪态唯一 h1 + 6 列表格 + 分页与条数计数', () => {
  const html = renderView();
  assert.equal(countH1(html), 1, '应有且仅有一个 h1');
  assert.match(html, /<h1[^>]*>用户管理<\/h1>/);
  assert.match(html, /ant-btn-primary/, '新增用户应为主按钮');
  for (const label of ['用户名', '邮箱', '角色', '状态', '创建时间', '操作']) {
    assert.ok(html.includes(label), `列头 ${label} 缺失`);
  }
  assert.ok(html.includes('张三'), '首行用户缺失');
  assert.ok(html.includes('zhangsan@example.com'), '邮箱列缺失');
  assert.ok(html.includes('管理员'), '角色列缺失');
  assert.ok(html.includes('正常'), '状态列缺失（文字必现）');
  assert.ok(html.includes('共 12 条'), '条数计数缺失');
  assert.match(html, /ant-pagination/, '分页缺失');
  assert.match(html, /aria-live="polite"/, '筛选计数/播报应 aria-live');
});

test('AC-2: 筛选无结果 → 表格内「无匹配用户」+ 清除筛选', () => {
  const html = renderView({ users: [], total: 0, hasFilters: true, keyword: 'zzz' });
  assert.ok(html.includes('无匹配用户'), '空态标题缺失');
  assert.ok(html.includes('清除筛选'), '清除筛选入口缺失');
  assert.ok(!html.includes('暂无用户'), '有筛选时不应显示「暂无用户」');
});

test('AC-2: 无数据且无筛选 →「暂无用户」+ 新建用户', () => {
  const html = renderView({ users: [], total: 0, hasFilters: false });
  assert.ok(html.includes('暂无用户'), '空态标题缺失');
  assert.ok(html.includes('系统中还没有任何用户'), '空态原因缺失');
  assert.match(html, /ant-btn-primary/, '新建用户应为主按钮');
});

test('AC-2: 列表接口失败 → 错误态（人话 + 技术细节 + 重试）', () => {
  const html = renderView({ listError: 'GET /api/users → 500（演示错误）' });
  assert.match(html, /role="alert"/, '错误态应有 role="alert"');
  assert.ok(html.includes('用户列表加载失败'), '错误标题缺失');
  assert.ok(html.includes('GET /api/users'), '错误详情缺失');
  assert.ok(html.includes('重 试') || html.includes('重试'), '重试按钮缺失');
});

test('AC-10: UsersPage SSR 首屏 = 表格骨架（role=status + 唯一 h1）', () => {
  // T18 接线：useQuery 依赖 QueryClient context；SSR 不跑 effect → 挂起即骨架。
  // finally clear()：缓存条目默认 gcTime=5min 定时器会挂住 node --test 进程
  //（与 dashboard.test.mjs AC-1 同惯例）。
  const client = createQueryClient();
  try {
    const html = renderToString(
      createElement(QueryClientProvider, { client }, createElement(UsersPage)),
    );
    assert.equal(countH1(html), 1, '应有且仅有一个 h1');
    assert.match(html, /role="status"/, '骨架应有 role="status"');
    assert.ok(html.includes('用户列表加载中'), '骨架播报缺失');
    assert.match(html, /ant-skeleton/, '应渲染 antd Skeleton');
    assert.match(html, /ant-btn-primary/, '新增用户应为主按钮');
  } finally {
    client.clear();
  }
});

test('AC-2: 新增表单弹窗 — 字段齐备 + 必填标记 + 提交按钮', () => {
  const html = renderToString(
    createElement(UserFormModal, {
      open: true,
      user: null,
      existingUsernames: ['张三'],
      submitting: false,
      error: null,
      onSubmit: noop,
      onCancel: noop,
    }),
  );
  assert.ok(html.includes('新增用户'), '标题缺失');
  for (const label of ['用户名', '邮箱', '角色', '状态', '备注']) {
    assert.ok(html.includes(label), `字段 ${label} 缺失`);
  }
  const requiredMarks = html.match(/ant-form-item-required/g) ?? [];
  assert.ok(requiredMarks.length >= 3, '用户名/邮箱/角色应有必填标记');
  assert.ok(html.includes('提 交') || html.includes('提交'), '提交按钮缺失');
  assert.ok(!html.includes('张三'), '新增态不应残留编辑值');
});

test('AC-2: 编辑回填 + 提交失败错误留在弹窗内（role=alert，保留输入）', () => {
  const html = renderToString(
    createElement(UserFormModal, {
      open: true,
      user: usersSeed[0],
      existingUsernames: ['张三', '李四'],
      submitting: false,
      error: '保存失败：服务端校验未通过（演示），请调整后重试。',
      onSubmit: noop,
      onCancel: noop,
    }),
  );
  assert.ok(html.includes('编辑用户 张三'), '编辑标题缺失');
  assert.ok(html.includes('value="张三"'), '用户名未回填');
  assert.ok(html.includes('zhangsan@example.com'), '邮箱未回填');
  assert.match(html, /role="alert"/, '表单错误应有 role="alert"');
  assert.ok(html.includes('保存失败'), '错误文案缺失');
});

test('AC-2: 提交中确认按钮 loading，关闭入口禁用', () => {
  const html = renderToString(
    createElement(UserFormModal, {
      open: true,
      user: null,
      existingUsernames: [],
      submitting: true,
      error: null,
      onSubmit: noop,
      onCancel: noop,
    }),
  );
  assert.match(html, /ant-btn-loading/, '提交按钮应 loading');
  assert.match(html, /disabled/, '提交中关闭入口应禁用');
});

test('AC-2: 详情抽屉 — 字段成对展示 + 状态标签 + 编辑/关闭', () => {
  const user = usersSeed[0];
  const html = renderToString(
    createElement(DetailDrawer, {
      open: true,
      title: user.username,
      status: createElement('span', null, '正常'),
      items: [
        { label: '用户名', value: user.username },
        { label: '邮箱', value: user.email },
        { label: '角色', value: '管理员' },
        { label: '创建时间', value: user.createdAt },
      ],
      onClose: noop,
      onEdit: noop,
    }),
  );
  for (const text of ['用户名', '张三', 'zhangsan@example.com', '管理员', '2025-01-02 09:15']) {
    assert.ok(html.includes(text), `抽屉字段 ${text} 缺失`);
  }
  assert.ok(html.includes('关 闭') || html.includes('关闭'), '关闭按钮缺失');
  assert.ok(html.includes('编 辑') || html.includes('编辑'), '编辑入口缺失');
});

test('AC-2: 删除确认 — 标题含对象名 + 不可恢复说明 + 危险按钮', () => {
  const html = renderToString(
    createElement(ConfirmDialog, {
      open: true,
      title: '删除用户 张三？',
      description: '删除后该账号将立即停用且不可恢复，确定继续吗？',
      confirmText: '删除',
      danger: true,
      submitting: false,
      error: null,
      onConfirm: noop,
      onCancel: noop,
    }),
  );
  assert.ok(html.includes('删除用户 张三？'), '标题应含对象名');
  assert.ok(html.includes('不可恢复'), '影响说明缺失');
  assert.match(html, /ant-btn-dangerous/, '删除应为危险按钮');
});

test('AC-2: 列策略 — 桌面 6 列（详情/编辑/删除直出）vs 移动 3 列（更多下拉）', () => {
  const desktop = buildUserColumns({ isMobile: false, sortOrder: null, actions: ACTIONS });
  assert.deepEqual(
    desktop.map((column) => column.key),
    ['username', 'email', 'role', 'status', 'createdAt', 'actions'],
    '桌面应为 6 列',
  );
  const mobile = buildUserColumns({ isMobile: true, sortOrder: null, actions: ACTIONS });
  assert.deepEqual(
    mobile.map((column) => column.key),
    ['username', 'status', 'actions'],
    '移动应保留 用户名/状态/操作 3 列',
  );

  const user = usersSeed[0];
  const desktopHtml = renderToString(
    desktop.find((column) => column.key === 'actions').render(null, user, 0),
  );
  assert.ok(
    desktopHtml.includes('详情') && desktopHtml.includes('编辑') && desktopHtml.includes('删除'),
  );
  assert.equal(
    desktop.find((column) => column.key === 'actions').fixed,
    'right',
    '桌面操作列右固定',
  );

  const mobileHtml = renderToString(
    mobile.find((column) => column.key === 'actions').render(null, user, 0),
  );
  assert.ok(mobileHtml.includes('详情'), '移动详情应直出');
  assert.ok(mobileHtml.includes('更多操作'), '移动应有「更多」下拉');
  assert.ok(!mobileHtml.includes('编辑'), '移动不应直出编辑（收进下拉）');
});

test('AC-6（T18）: placeholderData 已删除，页面走 Query hooks，features/users 零 import mock', () => {
  const dir = new URL('../../src/features/users/', import.meta.url);
  // 页面级演示数据已整体迁入 Mock 层（只经 MSW HTTP 暴露），文件本身删除。
  assert.ok(!existsSync(new URL('placeholderData.ts', dir)), '页面级演示数据文件应已删除（T18）');
  const files = [
    'UsersPage.tsx',
    'UsersView.tsx',
    'UsersSkeleton.tsx',
    'UserFormModal.tsx',
    'userFormSchema.ts',
    'userColumns.tsx',
    'userLabels.ts',
    'hooks/queries.ts',
  ];
  for (const file of files) {
    const source = readFileSync(new URL(file, dir), 'utf8');
    const imports = source.match(/^import[\s\S]*?from\s+['"][^'"]+['"];?$/gm) ?? [];
    for (const statement of imports) {
      assert.ok(!/mock/i.test(statement), `${file} 不应 import mock：${statement}`);
    }
  }
  // 列表与增删改全部走 Query hooks；演示定时器（首拉/保存/删除模拟）不再存在。
  const page = readFileSync(new URL('UsersPage.tsx', dir), 'utf8');
  for (const hook of ['useUsersQuery', 'useCreateUser', 'useUpdateUser', 'useDeleteUser']) {
    assert.ok(page.includes(hook), `UsersPage 应使用 ${hook}`);
  }
  assert.ok(!page.includes('placeholderData'), 'UsersPage 不应再引用 placeholderData');
  assert.ok(!page.includes('INITIAL_LOAD_MS'), '首拉演示定时器应已移除（Query 挂起即骨架）');
  assert.ok(!page.includes('MUTATION_MS'), '保存/删除模拟定时器应已移除（真实 mutation）');
});

test('BETE-28 QA Bug①：防抖 effect 等值守卫 — keyword 未变化的首跑不重置页码（源码级）', () => {
  // QA 插桩 trace：mount → StrictMode remount 调度 ≈300ms 后的遗留定时器，
  // 在首载窗口内的 page:changed 2 之后 fire → setPage(1) 踩回第 1 页（偶现）。
  // 修复 = 定时器内 keyword 等值守卫（首跑/重挂载 no-op）；行为复跑走
  // users-browser.test.mjs（分页点击 / 防抖搜索 / 角色筛选回第 1 页）。
  const page = readFileSync(
    new URL('../../src/features/users/UsersPage.tsx', import.meta.url),
    'utf8',
  );
  assert.ok(page.includes('if (keyword !== keywordInput)'), '防抖定时器内应有 keyword 等值守卫');
  assert.match(
    page,
    /if \(keyword !== keywordInput\) \{\s*setKeyword\(keywordInput\);\s*setPage\(1\);\s*\}/,
    'setKeyword + setPage(1) 应整体包在守卫内（keyword 未变化 → no-op）',
  );
  assert.match(
    page,
    /\}, \[keywordInput, keyword\]\);/,
    'effect 依赖数组应含 keywordInput 与 keyword',
  );
  assert.ok(page.includes('}, SEARCH_DEBOUNCE_MS);'), '防抖定时器本体不应被移除');
});

test('AC-2: 窄屏骨架降列（源码级 less）— 移动隐藏次要表头', () => {
  // 筛选满宽、骨架 3 列可见、弹窗窄屏宽度的行为实测走 users-browser.test.mjs；
  // 这里只保留浏览器难以稳定捕捉的 less 静态断言（隐藏规则本身）。
  const skeletonLess = readFileSync(
    new URL('../../src/features/users/UsersSkeleton.module.less', import.meta.url),
    'utf8',
  );
  assert.match(
    skeletonLess,
    /@media \(max-width: 767px\)[\s\S]*?display:\s*none/,
    '移动骨架应隐藏次要列',
  );
});
