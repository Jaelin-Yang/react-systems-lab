/**
 * BETE-26 / T10 Query hooks 集成（AC-4 / AC-5 / AC-9，裁定 1：hooks 层断言）。
 *  - AC-4：列表/详情 useQuery、增删改 useMutation、invalidateQueries 精准失效、
 *    CRUD 往返一致（真实 effect + 真实 MSW HTTP，经 renderHook helper）；
 *  - AC-5：搜索/分页参数换 Key —— 旧缓存保留、新结果不串；
 *  - AC-9：src/features/ 全树零直接 import mock 数据文件。
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, URL } from 'node:url';
import { createElement } from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import { apiClient } from '@/api/client';
import { renderHook, waitFor } from '../helpers/renderHook.mjs';
import {
  useCreateProduct,
  useDeleteProduct,
  useProductQuery,
  useProductsQuery,
  useUpdateProduct,
} from '@/features/products/hooks/queries';
import { createQueryClient } from '@/api/queryClient';
import { productKeys } from '@/api/queryKeys';
import { createMockServer } from '@/mocks/server';

// node 下 axios 需要绝对地址（与 client.test.mjs 同惯例）
apiClient.defaults.baseURL = 'http://localhost';

/** 用例级环境：独立 MSW server + 独立 QueryClient（互不污染缓存与网络）。 */
async function withQueryEnv(fn) {
  const server = createMockServer('success');
  server.listen({ onUnhandledFrame: 'bypass' });
  // retryDelay=0 只为测试提速；retry 判定仍走默认策略（queryClient.test.mjs 覆盖）
  const client = createQueryClient({ defaultOptions: { queries: { retryDelay: () => 0 } } });
  const wrapper = ({ children }) => createElement(QueryClientProvider, { client }, children);
  try {
    await fn({ client, wrapper });
  } finally {
    client.clear();
    server.close();
  }
}

// 裁定 3（T19）：虚拟模式以 page=1 + 大 pageSize 一次拉全量（≥ 5,284）——
// 本常量与虚拟模式同契约；否则新增行落在页尾（插入序），CRUD 断言取不到。
const LIST_PARAMS = { page: 1, pageSize: 10_000 };

test('AC-4：列表与详情 useQuery —— 数据落地、缓存条目与 Key 一致、空 id 不发请求', async () => {
  await withQueryEnv(async ({ client, wrapper }) => {
    const view = renderHook(
      (props) => ({
        list: useProductsQuery(props.listParams),
        detail: useProductQuery(props.id),
      }),
      { wrapper, initialProps: { listParams: LIST_PARAMS, id: '' } },
    );
    try {
      // 首屏：列表加载；详情 id 为空 → enabled 守卫不发请求
      await waitFor(() => view.result.current?.list.data, { message: '列表首屏加载' });
      assert.equal(view.result.current.list.data.total, 5284);
      assert.equal(
        view.result.current.list.data.items.length,
        5284,
        'pageSize=10000 一次取全（与虚拟模式全量拉取同契约）',
      );
      assert.equal(
        view.result.current.detail.fetchStatus,
        'idle',
        '空 id 详情必须停在 idle（不发请求）',
      );

      // 详情启用 → 加载落地
      view.render({ listParams: LIST_PARAMS, id: 'p_001' });
      await waitFor(() => view.result.current.detail.data, { message: '详情加载' });
      assert.equal(view.result.current.detail.data.id, 'p_001');
      assert.equal(view.result.current.detail.data.name, '无线耳机 A01');

      // 缓存条目 ↔ Query Key 结构一致（Key 约定的可观察面）
      assert.deepEqual(
        client.getQueryData(productKeys.list(LIST_PARAMS)),
        view.result.current.list.data,
        '列表缓存必须挂在 list(params) Key 下',
      );
      assert.deepEqual(
        client.getQueryData(productKeys.detail('p_001')),
        view.result.current.detail.data,
        '详情缓存必须挂在 detail(id) Key 下',
      );
    } finally {
      view.unmount();
    }
  });
});

test('AC-5：搜索参数整体进 Key —— 换参数换条目，旧缓存保留、结果互不串', async () => {
  await withQueryEnv(async ({ client, wrapper }) => {
    const paramsA = { q: '耳机', page: 1, pageSize: 5 };
    const paramsB = { q: '咖啡', page: 1, pageSize: 5 };
    const view = renderHook((props) => useProductsQuery(props.params), {
      wrapper,
      initialProps: { params: paramsA },
    });
    try {
      await waitFor(() => view.result.current?.data?.items.length === 1, {
        message: '搜索 A（耳机）加载',
      });
      assert.equal(view.result.current.data.items[0].id, 'p_001', 'A 应命中无线耳机');
      const snapshotA = client.getQueryData(productKeys.list(paramsA));

      // 换搜索词 → 换 Key → 换条目
      view.render({ params: paramsB });
      await waitFor(() => view.result.current?.data?.items[0]?.id === 'p_013', {
        message: '搜索 B（咖啡）加载',
      });
      assert.equal(view.result.current.data.items[0].name, '手冲咖啡豆 F1');

      // 旧 Key 缓存原样保留（不被清、不被 B 覆盖）
      assert.deepEqual(
        client.getQueryData(productKeys.list(paramsA)),
        snapshotA,
        '换 Key 后 A 的缓存必须原样保留',
      );
      assert.deepEqual(
        client.getQueryData(productKeys.list(paramsB)),
        view.result.current.data,
        '当前数据必须挂在 B 的 Key 下',
      );

      // 两个参数组合 = 两个独立缓存条目
      const listEntries = client
        .getQueryCache()
        .getAll()
        .filter((query) => query.queryKey[1] === 'list');
      assert.equal(listEntries.length, 2, 'A/B 应各占一个缓存条目');
    } finally {
      view.unmount();
    }
  });
});

test('BETE-29 AC-3：翻页换 Key 过渡期保留上一页数据（keepPreviousData，不闪无数据骨架）', async () => {
  await withQueryEnv(async ({ wrapper }) => {
    // 观察数组：在 hookFn 内逐次快照渲染结果，避免对异步 root.render 做同步断言。
    const observed = [];
    const view = renderHook(
      (params) => {
        const query = useProductsQuery(params);
        observed.push({
          isPending: query.isPending,
          isPlaceholderData: query.isPlaceholderData,
          data: query.data,
        });
        return query;
      },
      { wrapper, initialProps: { page: 1, pageSize: 10 } },
    );
    try {
      await waitFor(() => view.result.current?.data?.items.length === 10, {
        message: '首页加载（pageSize=10 取前 10 条）',
      });
      assert.equal(view.result.current.data.items[0].id, 'p_001', '首页首行 p_001');
      // 首屏就绪后再切页：清空观察，只记录换 Key 过渡期
      observed.length = 0;

      view.render({ page: 2, pageSize: 10 });
      await waitFor(() => view.result.current?.data?.items[0]?.id === 'p_011', {
        message: '第 2 页加载（首行 p_011）',
      });

      assert.ok(
        observed.some((entry) => entry.isPlaceholderData),
        '换 Key 过渡期应出现 isPlaceholderData=true（上一页数据顶位）',
      );
      assert.ok(
        !observed.some((entry) => entry.isPending && entry.data === undefined),
        '过渡期不得出现无数据的 pending（页面骨架触发条件）',
      );
      assert.ok(
        observed.some((entry) => entry.data?.items[0]?.id === 'p_001'),
        '过渡期应以首页数据顶位渲染',
      );
    } finally {
      view.unmount();
    }
  });
});

test('BETE-29 QA S2：模式切换（pageSize 10 → 10_000）不顶位占位数据 —— 回退骨架', async () => {
  await withQueryEnv(async ({ wrapper }) => {
    const observed = [];
    const view = renderHook(
      (params) => {
        const query = useProductsQuery(params);
        observed.push({
          isPending: query.isPending,
          isPlaceholderData: query.isPlaceholderData,
          data: query.data,
        });
        return query;
      },
      { wrapper, initialProps: { page: 1, pageSize: 10 } },
    );
    try {
      await waitFor(() => view.result.current?.data?.items.length === 10, {
        message: '普通页加载（pageSize=10）',
      });
      observed.length = 0;

      // 模式切换：pageSize 10 → 10_000（跨形态换数据，虚拟全量）
      view.render({ page: 1, pageSize: 10_000 });
      await waitFor(() => view.result.current?.data?.items.length === 5284, {
        message: '虚拟全量加载（pageSize=10_000 取 5284 条）',
      });

      assert.ok(
        !observed.some((entry) => entry.isPlaceholderData),
        '跨形态换数据（pageSize 变化）不得顶位 10 行占位数据',
      );
      assert.ok(
        observed.some((entry) => entry.isPending && entry.data === undefined),
        '过渡应回退无数据 pending（骨架分支）—— 10 行占位会让虚拟列表挂载时 scrollTop 被夹取、全量到位后不恢复',
      );
    } finally {
      view.unmount();
    }
  });
});

test('AC-4：增删改 useMutation —— CRUD 往返一致，详情直写 + 列表精准失效重拉', async () => {
  await withQueryEnv(async ({ client, wrapper }) => {
    const view = renderHook(
      () => ({
        list: useProductsQuery(LIST_PARAMS),
        create: useCreateProduct(),
        update: useUpdateProduct(),
        remove: useDeleteProduct(),
      }),
      { wrapper },
    );
    try {
      await waitFor(() => view.result.current?.list.data?.total === 5284, { message: '列表首屏' });

      // 新增：详情缓存即时写入（服务端返回值）+ 列表失效重拉后入列
      view.result.current.create.mutate({
        sku: 'SKU-NEW-1',
        name: '测试新品 T10',
        category: 'digital',
        price: 9.9,
        stock: 3,
        status: 'on_sale',
      });
      await waitFor(() => view.result.current.create.isSuccess, { message: '新增完成' });
      const created = view.result.current.create.data;
      assert.equal(created.name, '测试新品 T10');
      assert.deepEqual(
        client.getQueryData(productKeys.detail(created.id)),
        created,
        '新增后详情缓存应即时写入变更返回值',
      );
      await waitFor(() => view.result.current.list.data.items.some((p) => p.id === created.id), {
        message: '列表失效重拉后包含新品',
      });
      assert.equal(view.result.current.list.data.total, 5285, '重拉后总数 +1');

      // 更新：详情 = 服务端真值；列表行反映改名
      view.result.current.update.mutate({ id: 'p_001', patch: { name: '无线耳机 A01-T10' } });
      await waitFor(() => view.result.current.update.isSuccess, { message: '更新完成' });
      const updated = view.result.current.update.data;
      assert.equal(updated.name, '无线耳机 A01-T10');
      assert.deepEqual(
        client.getQueryData(productKeys.detail('p_001')),
        updated,
        '详情缓存必须等于变更返回值',
      );
      await waitFor(
        () =>
          view.result.current.list.data.items.find((p) => p.id === 'p_001')?.name ===
          '无线耳机 A01-T10',
        { message: '列表重拉反映改名' },
      );

      // 删除：列表移除 + 详情缓存清除（不留脏数据）
      view.result.current.remove.mutate(created.id);
      await waitFor(() => view.result.current.remove.isSuccess, { message: '删除完成' });
      await waitFor(() => !view.result.current.list.data.items.some((p) => p.id === created.id), {
        message: '列表重拉移除已删项',
      });
      assert.equal(view.result.current.list.data.total, 5284, '删除后总数恢复');
      assert.equal(
        client.getQueryData(productKeys.detail(created.id)),
        undefined,
        '删除后详情缓存必须被移除',
      );
      assert.equal(
        client.getQueryState(productKeys.detail(created.id)),
        undefined,
        '删除后不应残留缓存条目',
      );
    } finally {
      view.unmount();
    }
  });
});

test('AC-4：invalidateQueries 精准失效 —— 只动列表变体，未涉及详情不受波及', async () => {
  await withQueryEnv(async ({ client, wrapper }) => {
    const view = renderHook(
      () => ({
        list: useProductsQuery(LIST_PARAMS),
        detailA: useProductQuery('p_001'),
        detailB: useProductQuery('p_002'),
        update: useUpdateProduct(),
      }),
      { wrapper },
    );
    try {
      await waitFor(
        () => {
          const s = view.result.current;
          return s?.list.data && s.detailA.data && s.detailB.data;
        },
        { message: '列表与两个详情就绪' },
      );

      const listKey = productKeys.list(LIST_PARAMS);
      const keyB = productKeys.detail('p_002');
      const listBefore = client.getQueryState(listKey);
      const bBefore = client.getQueryState(keyB);
      assert.ok(listBefore.dataUpdatedAt > 0 && bBefore.dataUpdatedAt > 0, '前置状态应已就绪');

      // 更新 A：详情 A 走 setQueryData 直写；列表失效重拉；详情 B 不在失效范围
      view.result.current.update.mutate({ id: 'p_001', patch: { price: 12345 } });
      await waitFor(() => view.result.current.update.isSuccess, { message: '更新完成' });
      await waitFor(() => client.getQueryData(productKeys.detail('p_001'))?.price === 12345, {
        message: '详情 A 即时一致（服务端真值）',
      });

      // 详情 B：未被标记失效、未被重拉 —— 精准失效的负向断言
      const bAfter = client.getQueryState(keyB);
      assert.equal(bAfter.isInvalidated, false, '未涉及的详情 B 不得被标记失效');
      assert.equal(bAfter.dataUpdatedAt, bBefore.dataUpdatedAt, '未涉及的详情 B 不得被重拉');
      assert.equal(
        view.result.current.detailB.data.price,
        bBefore.data.price,
        'B 的展示数据不受 A 的变更波及',
      );

      // 列表：被失效并完成重拉（dataUpdatedAt 前进）
      await waitFor(
        () => {
          const s = client.getQueryState(listKey);
          return s && !s.isInvalidated && s.dataUpdatedAt > listBefore.dataUpdatedAt;
        },
        { message: '列表失效并重拉完成' },
      );
      const rowA = client.getQueryData(listKey).items.find((p) => p.id === 'p_001');
      assert.equal(rowA.price, 12345, '列表重拉后应包含新价格');

      // 详情 A 自身也未被 invalidate（直写而非失效重拉）
      assert.equal(
        client.getQueryState(productKeys.detail('p_001')).isInvalidated,
        false,
        '详情 A 走 setQueryData 直写，不应被标记失效',
      );
    } finally {
      view.unmount();
    }
  });
});

test('AC-9：src/features/ 全树零直接 import mock 数据文件（含 queries.ts）', () => {
  // 字符串路径遍历（与 acceptance.test.mjs 的 srcFiles 同惯例）——
  // URL 相对解析在嵌套目录会丢末段（base 无尾斜杠），已踩过坑。
  const featuresDir = fileURLToPath(new URL('../../src/features/', import.meta.url));
  const files = [];

  (function walk(dir) {
    for (const entry of readdirSync(dir)) {
      const path = join(dir, entry);
      if (statSync(path).isDirectory()) {
        walk(path);
      } else if (/\.(?:ts|tsx|js|jsx)$/.test(entry)) {
        files.push({ name: entry, path });
      }
    }
  })(featuresDir);

  assert.ok(files.length > 0, 'features/ 下应有源文件');
  assert.ok(
    files.some((file) => file.name === 'queries.ts'),
    'queries.ts 必须在扫描范围内（AC-9 对 hooks 文件同样生效）',
  );

  for (const { name, path } of files) {
    const source = readFileSync(path, 'utf8');
    const imports = source.match(/^import[\s\S]*?from\s+['"][^'"]+['"];?$/gm) ?? [];
    for (const statement of imports) {
      assert.ok(!/mock/i.test(statement), `${name} 不应直接 import mock：${statement}`);
    }
  }
});
