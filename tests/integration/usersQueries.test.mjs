/**
 * BETE-28 / T18 AC-3：用户域数据链集成（真实 effect + 真实 MSW HTTP）。
 *  - 列表 useQuery 落地、参数（q/role/status/sortOrder/page/pageSize）整体进
 *    Query Key：不同参数 = 不同缓存条目，互不串写；
 *  - 增删改 useMutation → 前缀失效 userKeys.lists()：非激活的其它参数条目
 *    也被标记失效（前缀语义，非精确 Key），下次挂载重拉；
 *  - fail 前缀保存 → MSW 400 信封 → ApiError.message 透传（表单 role=alert 直接可用）；
 *  - BETE-30 AC-2：全量预检显式 staleTime —— 短时间二次开弹窗不重拉全量，
 *    CRUD 前缀失效仍强制重拉（新鲜度不靠 staleTime）。
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { URL } from 'node:url';
import { createElement } from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import { apiClient } from '@/api/client';
import { getUsers } from '@/api/users';
import { renderHook, waitFor } from '../helpers/renderHook.mjs';
import {
  ALL_USERS_PARAMS,
  ALL_USERNAMES_STALE_TIME,
  useAllUsernamesQuery,
  useCreateUser,
  useDeleteUser,
  useUsersQuery,
} from '@/features/users/hooks/queries';
import { createQueryClient } from '@/api/queryClient';
import { userKeys } from '@/api/queryKeys';
import { createMockServer } from '@/mocks/server';

// node 下 axios 需要绝对地址（与 queries.test.mjs 同惯例）
apiClient.defaults.baseURL = 'http://localhost';

/** 用例级环境：独立 MSW server + 独立 QueryClient（互不污染缓存与网络）。 */
async function withQueryEnv(fn) {
  const server = createMockServer('success');
  server.listen({ onUnhandledFrame: 'bypass' });
  const client = createQueryClient({ defaultOptions: { queries: { retryDelay: () => 0 } } });
  const wrapper = ({ children }) => createElement(QueryClientProvider, { client }, children);
  try {
    await fn({ client, wrapper, server });
  } finally {
    client.clear();
    server.close();
  }
}

const BASE_PARAMS = { page: 1, pageSize: 10 };
const SEARCH_PARAMS = { ...BASE_PARAMS, q: '郑十' };

test('AC-3：列表 useQuery 落地 —— 数据与 userKeys 缓存条目一一对应', async () => {
  await withQueryEnv(async ({ client, wrapper }) => {
    const view = renderHook(() => useUsersQuery(BASE_PARAMS), { wrapper });
    try {
      await waitFor(() => view.result.current?.data, { message: '用户列表首屏加载' });
      const { data } = view.result.current;
      assert.equal(data.total, 12, '种子共 12 条');
      assert.equal(data.items.length, 10, 'pageSize=10 取首页 10 条');
      assert.deepEqual(client.getQueryData(userKeys.list(BASE_PARAMS)), data, '缓存挂 list Key');
    } finally {
      view.unmount();
    }
  });
});

test('AC-3：参数整体进 Key —— q 变化换缓存条目，旧条目保留、结果不串', async () => {
  await withQueryEnv(async ({ client, wrapper }) => {
    const view = renderHook((params) => useUsersQuery(params), {
      wrapper,
      initialProps: BASE_PARAMS,
    });
    try {
      await waitFor(() => view.result.current?.data, { message: '全量首屏' });
      const baseData = view.result.current.data;
      assert.equal(baseData.total, 12);

      // 换参数（搜索）→ 新 Key、新条目；旧条目原样保留（互不串写）
      view.render(SEARCH_PARAMS);
      await waitFor(() => view.result.current?.data?.total === 1, { message: '搜索结果加载' });
      assert.equal(view.result.current.data.items[0].username, '郑十');
      assert.deepEqual(
        client.getQueryData(userKeys.list(BASE_PARAMS)),
        baseData,
        '旧参数缓存条目应原样保留',
      );
      assert.notDeepEqual(
        client.getQueryData(userKeys.list(SEARCH_PARAMS)),
        baseData,
        '不同参数必须是不同缓存条目',
      );

      // 回切旧参数：缓存条目仍在（gcTime 内），结果回到全量
      view.render(BASE_PARAMS);
      await waitFor(() => view.result.current?.data?.total === 12, {
        message: '回切旧参数恢复全量',
      });
      const searchData = client.getQueryData(userKeys.list(SEARCH_PARAMS));
      assert.equal(searchData.total, 1, '搜索条目不因回切被清写');
      assert.equal(searchData.items[0].username, '郑十', '搜索条目内容保持');
    } finally {
      view.unmount();
    }
  });
});

test('BETE-29 AC-1：全量用户名预检查询 —— enabled 才拉、一次取全 12 条、缓存挂 ALL_USERS Key', async () => {
  await withQueryEnv(async ({ client, wrapper }) => {
    // 初始 disabled（弹窗未开）→ 不发请求、无数据
    const view = renderHook((enabled) => useAllUsernamesQuery(enabled), {
      wrapper,
      initialProps: false,
    });
    try {
      await waitFor(() => view.result.current?.fetchStatus === 'idle', {
        message: 'disabled 时应停在 idle（不发请求）',
      });
      assert.equal(view.result.current.data, undefined, 'disabled 期间不应有数据');
      assert.equal(
        client.getQueryData(userKeys.list(ALL_USERS_PARAMS)),
        undefined,
        'disabled 期间不应写缓存',
      );

      // 启用（弹窗打开）→ 拉全量：跨页用户名（黄澈/徐澜在第 2 页）也必须在集合内
      view.render(true);
      await waitFor(() => view.result.current?.data, { message: '全量用户名预检加载' });
      const { data } = view.result.current;
      assert.equal(data.total, 12, 'pageSize=10_000 应一次取全 12 条');
      const names = data.items.map((user) => user.username);
      for (const name of ['张三', '黄澈', '徐澜']) {
        assert.ok(names.includes(name), `跨页用户名 ${name} 应在全量集合内`);
      }
      assert.deepEqual(
        client.getQueryData(userKeys.list(ALL_USERS_PARAMS)),
        data,
        '缓存应挂 userKeys.list(ALL_USERS_PARAMS)',
      );
    } finally {
      view.unmount();
    }
  });
});

test('BETE-30 AC-2：全量预检显式 staleTime —— 短时间二次打开不重拉全量，CRUD 失效仍强制重拉', async () => {
  await withQueryEnv(async ({ client, wrapper, server }) => {
    // 只数 pageSize=10_000 的全量预检请求（本用例里唯一会打它的就是该 hook）
    const counts = { full: 0 };
    server.events.on('request:start', ({ request }) => {
      if (new URL(request.url).searchParams.get('pageSize') === '10000') counts.full += 1;
    });

    const view = renderHook((enabled) => useAllUsernamesQuery(enabled), {
      wrapper,
      initialProps: false,
    });
    const createView = renderHook(() => useCreateUser(), { wrapper });
    try {
      // 首次打开弹窗 → 拉一次全量
      view.render(true);
      await waitFor(() => view.result.current?.data, { message: '首次开弹窗拉全量' });
      assert.equal(counts.full, 1, '首次打开应请求一次全量');

      // 显式缓存策略落在该查询上（query.options 反映挂载 observer 的合并配置）
      const fullKey = userKeys.list(ALL_USERS_PARAMS);
      const fullQuery = client.getQueryCache().find({ queryKey: fullKey });
      assert.equal(
        fullQuery?.options.staleTime,
        ALL_USERNAMES_STALE_TIME,
        '预检查询应显式声明 staleTime（而非吃全局默认）',
      );
      const firstUpdatedAt = client.getQueryState(fullKey)?.dataUpdatedAt;

      // 关弹窗（enabled=false 提交一帧）→ 短时间再开：staleTime 窗口内命中缓存
      view.render(false);
      await new Promise((resolve) => globalThis.setTimeout(resolve, 20));
      view.render(true);
      await waitFor(() => view.result.current?.data, { message: '二次打开命中缓存' });
      await new Promise((resolve) => globalThis.setTimeout(resolve, 100)); // 留出误重拉的触发窗口
      assert.equal(counts.full, 1, '窗口内二次打开不应重复拉全量');
      assert.equal(
        client.getQueryState(fullKey)?.dataUpdatedAt,
        firstUpdatedAt,
        '缓存条目不应被重拉刷新',
      );

      // CRUD 前缀失效 → 已挂载的预检查询立即重拉（staleTime 不吃掉失效语义，
      // 跨页重名预检的新鲜度仍由 mutations 保证）
      createView.result.current.mutate({
        username: 'bete30_cache',
        email: 'bete30_cache@example.com',
        role: 'viewer',
        status: 'active',
        note: '',
      });
      await waitFor(() => counts.full === 2, { message: 'mutation 前缀失效应强制重拉全量' });
      await waitFor(() => view.result.current?.data?.total === 13, {
        message: '重拉后应含新建行',
      });
    } finally {
      view.unmount();
      createView.unmount();
    }
  });
});

test('BETE-29 AC-3：翻页换 Key 过渡期保留上一页数据（keepPreviousData，不闪无数据骨架）', async () => {
  await withQueryEnv(async ({ wrapper }) => {
    // 观察数组：在 hookFn 内逐次快照渲染结果，避免对异步 root.render 做同步断言。
    const observed = [];
    const view = renderHook(
      (params) => {
        const query = useUsersQuery(params);
        observed.push({
          isPending: query.isPending,
          isPlaceholderData: query.isPlaceholderData,
          data: query.data,
        });
        return query;
      },
      { wrapper, initialProps: BASE_PARAMS },
    );
    try {
      await waitFor(() => view.result.current?.data, { message: '首页加载' });
      assert.equal(view.result.current.data.items.length, 10, '首页 10 行');
      // 首屏就绪后再切页：清空观察，只记录换 Key 过渡期
      observed.length = 0;

      view.render({ page: 2, pageSize: 10 });
      await waitFor(() => view.result.current?.data?.items.length === 2, {
        message: '第 2 页加载（12 条 → 末页 2 行）',
      });

      assert.ok(
        observed.some((entry) => entry.isPlaceholderData),
        '换 Key 过渡期应出现 isPlaceholderData=true（上一页数据顶位）',
      );
      assert.ok(
        !observed.some((entry) => entry.isPending && entry.data === undefined),
        '过渡期不得出现无数据的 pending（页面骨架触发条件）',
      );
      // 过渡期顶位的是旧数据（首页 10 行），而非空数组
      assert.ok(
        observed.some((entry) => entry.data !== undefined && entry.data.items.length === 10),
        '过渡期应以首页数据顶位渲染',
      );
    } finally {
      view.unmount();
    }
  });
});

test('AC-3：create 成功 → 前缀失效 userKeys.lists()（含非激活参数条目）→ 列表重拉', async () => {
  await withQueryEnv(async ({ client, wrapper }) => {
    // 激活条目：搜索组合（mutation 期间保持挂载，验证激活条目失效后自动重拉）
    const view = renderHook((params) => useUsersQuery(params), {
      wrapper,
      initialProps: SEARCH_PARAMS,
    });
    const createView = renderHook(() => useCreateUser(), { wrapper });
    try {
      await waitFor(() => view.result.current?.data?.total === 1, { message: '搜索首屏' });

      // 预热一个「非激活」全量条目（只进缓存、不挂载）——前缀失效必须打到它
      await client.prefetchQuery({
        queryKey: userKeys.list(BASE_PARAMS),
        queryFn: ({ signal }) => getUsers(BASE_PARAMS, { signal }),
      });
      const baseKey = userKeys.list(BASE_PARAMS);
      const searchKey = userKeys.list(SEARCH_PARAMS);
      assert.equal(client.getQueryState(baseKey)?.isInvalidated, false, '预热后未失效');
      const searchUpdatedAt = client.getQueryState(searchKey)?.dataUpdatedAt ?? 0;

      createView.result.current.mutate({
        username: 'ac3_created',
        email: 'ac3@example.com',
        role: 'viewer',
        status: 'active',
        note: '',
      });

      // 非激活条目被前缀失效标记（精确 Key 失效打不到它）
      await waitFor(() => client.getQueryState(baseKey)?.isInvalidated === true, {
        message: '前缀失效应触达非激活参数条目',
      });
      // 激活条目失效后自动重拉（dataUpdatedAt 前进）
      await waitFor(() => (client.getQueryState(searchKey)?.dataUpdatedAt ?? 0) > searchUpdatedAt, {
        message: '激活条目失效后重拉',
      });
      assert.equal(
        client.getQueryState(baseKey)?.isInvalidated,
        true,
        '非激活条目保持失效标记待挂载',
      );
      assert.equal(view.result.current.data.total, 1, '新建用户不命中搜索词，仍为 1 条');

      // 回切全量：失效条目挂载即重拉 → 13 条（新建行追加在末页，首页仍是前 10 条种子）
      view.render(BASE_PARAMS);
      await waitFor(() => view.result.current?.data?.total === 13, {
        message: '回切后列表重拉为 13 条',
      });
      assert.equal(view.result.current.data.items.length, 10, '首页仍按 pageSize=10 截取');
      // 新建行确实入库：翻到第 2 页查到（追加在末尾 → 落最后一页）。
      // 断言必须用「仅第 2 页成立」的信号（3 行）—— total=13 在首页旧数据上
      // 同样为真，直接等 total 会拿到未切换前的 stale 结果。
      view.render({ page: 2, pageSize: 10 });
      await waitFor(() => view.result.current?.data?.items.length === 3, {
        message: '第 2 页加载（13 条 → 末页 3 行）',
      });
      assert.equal(view.result.current.data.total, 13, '第 2 页总数仍为 13');
      assert.ok(
        view.result.current.data.items.some((u) => u.username === 'ac3_created'),
        '新建行应出现在第 2 页',
      );
    } finally {
      view.unmount();
      createView.unmount();
    }
  });
});

test('AC-3：delete 成功 → 前缀失效重拉，总数减一', async () => {
  await withQueryEnv(async ({ wrapper }) => {
    const view = renderHook(
      () => ({
        list: useUsersQuery(BASE_PARAMS),
        remove: useDeleteUser(),
      }),
      { wrapper },
    );
    try {
      await waitFor(() => view.result.current?.list.data, { message: '列表首屏' });
      assert.equal(view.result.current.list.data.total, 12);

      view.result.current.remove.mutate('u-01');
      await waitFor(() => view.result.current.list.data?.total === 11, {
        message: '删除后列表重拉为 11 条',
      });
      assert.ok(
        !view.result.current.list.data.items.some((u) => u.id === 'u-01'),
        '被删行不应再出现',
      );
    } finally {
      view.unmount();
    }
  });
});

test('AC-3：fail 前缀保存 → MSW 400 → ApiError.message 透传（含「保存失败」）', async () => {
  await withQueryEnv(async ({ wrapper }) => {
    const view = renderHook(() => useCreateUser(), { wrapper });
    try {
      await waitFor(() => view.result.current, { message: 'mutation hook 首屏挂载' });
      await assert.rejects(
        () =>
          view.result.current.mutateAsync({
            username: 'fail_qa',
            email: 'fail@example.com',
            role: 'viewer',
            status: 'active',
            note: '',
          }),
        (error) => {
          assert.equal(error.status, 400, '应归一为 http 400');
          assert.match(error.message, /保存失败/, '信封消息应透传到 ApiError.message');
          return true;
        },
      );
    } finally {
      view.unmount();
    }
  });
});
