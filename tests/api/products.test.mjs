/**
 * BETE-26 / T10 商品 service 层契约（AC-4 的请求半边 + T09 取消衔接）。
 *  - 列表：搜索 / 分页 / 分类筛选经 query string 下发，端点真实过滤；
 *  - 详情：未命中 404 → ApiError(kind='http')；
 *  - CRUD：新增 / 更新 / 删除与列表、详情往返一致（经 MSW HTTP，不直连内存）；
 *  - 取消衔接：signal 贯穿到 axios，中止归类 kind=cancel（T09 约定在 T10 调用链仍成立）。
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { http, HttpResponse, delay } from 'msw';
import { apiClient } from '@/api/client';
import { ApiError } from '@/api/errors';
import {
  createProduct,
  deleteProduct,
  getProduct,
  getProducts,
  updateProduct,
} from '@/api/products';
import { MAX_PAGE_SIZE, PRODUCTS_PATH } from '@/mocks/handlers/products';
import { createMockServer } from '@/mocks/server';
import { createProductSeed, PRODUCT_COUNT } from '@/mocks/data/products';

// node 下 axios 需要绝对地址（与 client.test.mjs 同惯例）
apiClient.defaults.baseURL = 'http://localhost';

/** 用例级 server：每例独立启停（沿用 abortScope.test.mjs 惯例）。 */
async function withServer(scenario, fn, extraHandlers = []) {
  const server = createMockServer(scenario);
  server.listen({ onUnhandledFrame: 'bypass' });
  if (extraHandlers.length > 0) server.use(...extraHandlers);
  try {
    await fn(server);
  } finally {
    server.close();
  }
}

test('列表：默认分页 10 条 / 搜索只命中目标 / 分类筛选 / 第二页切片', async () => {
  await withServer('success', async () => {
    // 默认：page=1 pageSize=10，种子 5,284 条（T19 AC-4 大数据）
    const first = await getProducts();
    assert.equal(first.page, 1);
    assert.equal(first.pageSize, 10);
    assert.equal(first.total, 5284, '种子共 5,284 条');
    assert.equal(first.items.length, 10, '默认每页 10 条');

    // 搜索 q=耳机：只命中锚点「无线耳机 A01」（生成池不含「耳机」，保持精确）
    const searched = await getProducts({ q: '耳机' });
    assert.equal(searched.total, 1, '搜索应精确命中 1 条');
    assert.equal(searched.items[0].id, 'p_001');
    assert.ok(searched.items[0].name.includes('耳机'));

    // 分类筛选：digital = 锚点 4 + 生成 877（genIndex%6===0 轮转）= 881 条
    const digital = await getProducts({ category: 'digital' });
    assert.equal(digital.total, 881, 'digital 类 881 条');
    assert.ok(
      digital.items.every((p) => p.category === 'digital'),
      '分类筛选必须真实生效',
    );

    // 第 2 页切片与第 1 页不重叠
    const page2 = await getProducts({ page: 2, pageSize: 10 });
    assert.equal(page2.page, 2);
    assert.equal(page2.items.length, 10, '5,284 条 / 每页 10 → 第 2 页 10 条');
    const page1Ids = new Set(first.items.map((p) => p.id));
    assert.ok(
      page2.items.every((p) => !page1Ids.has(p.id)),
      '分页切片不得与第 1 页重叠',
    );
  });
});

test('详情：命中返回完整结构；未命中 404 → ApiError(kind=http)', async () => {
  await withServer('success', async () => {
    const product = await getProduct('p_001');
    assert.equal(product.id, 'p_001');
    assert.equal(product.sku, 'SKU-1001');
    assert.equal(product.category, 'digital');
    assert.equal(product.status, 'on_sale');
    assert.ok(product.description.length > 0, '描述字段应存在');

    await assert.rejects(
      // p_999 已落在 5,284 种子内（生成 id 至 p_5284），改用永不存在的 id。
      () => getProduct('p_99999'),
      (err) => {
        assert.ok(err instanceof ApiError, '404 必须归一为 ApiError');
        assert.equal(err.kind, 'http');
        assert.equal(err.status, 404);
        return true;
      },
      '未命中商品应 404',
    );
  });
});

test('CRUD 往返：新增入列 → 更新双端一致 → 删除后详情 404 且列表移除', async () => {
  await withServer('success', async () => {
    // 新增
    const created = await createProduct({
      sku: 'SKU-NEW-01',
      name: '测试新品 T10',
      category: 'digital',
      price: 9.9,
      stock: 3,
      status: 'on_sale',
      description: 'service 层 CRUD 测试',
    });
    assert.equal(created.id, 'p_5285', '服务端生成 id（种子 5,284 条后顺延）');

    // 列表能看到（搜索定位）
    const inList = await getProducts({ q: '测试新品 T10' });
    assert.equal(inList.total, 1, '新增后列表应能搜到');
    assert.equal(inList.items[0].id, created.id);

    // 更新：详情与列表同源一致
    const updated = await updateProduct(created.id, { name: '测试新品 T10 已改', price: 19.9 });
    assert.equal(updated.id, created.id);
    assert.equal(updated.name, '测试新品 T10 已改');
    assert.equal(updated.price, 19.9);
    assert.equal(updated.stock, created.stock, '部分更新不得丢字段');

    const detail = await getProduct(created.id);
    assert.deepEqual(detail, updated, '详情与变更返回值必须一致');
    const afterUpdate = await getProducts({ q: '测试新品 T10 已改' });
    assert.equal(afterUpdate.items[0].name, '测试新品 T10 已改', '列表行应反映更新');

    // 删除：列表移除 + 详情 404
    await deleteProduct(created.id);
    const gone = await getProducts({ q: '测试新品 T10 已改' });
    assert.equal(gone.total, 0, '删除后列表不再包含');
    await assert.rejects(
      () => getProduct(created.id),
      (err) => {
        assert.ok(err instanceof ApiError);
        assert.equal(err.status, 404);
        return true;
      },
      '删除后详情应 404',
    );
    await assert.rejects(
      () => deleteProduct(created.id),
      (err) => {
        assert.ok(err instanceof ApiError);
        assert.equal(err.status, 404, '重复删除应 404');
        return true;
      },
    );
  });
});

test('MAX_PAGE_SIZE 夹取（裁定 3 / T19）：pageSize 超限夹到 10_000，常规分页上限不变', async () => {
  // 裁定 3：虚拟模式以 page=1 + 大 pageSize 一次拉全量，MSW MAX_PAGE_SIZE 同步上调至
  // 10_000（≥ 生成总量 5,284）；超限仍被夹取 —— 夹取行为本身不变，仅上限值上调。
  await withServer('success', async () => {
    assert.equal(MAX_PAGE_SIZE, 10_000, 'MAX_PAGE_SIZE 应上调至 10_000');
    const clamped = await getProducts({ page: 1, pageSize: 99_999 });
    assert.equal(clamped.pageSize, 10_000, '超限 pageSize 应被夹到 10_000');
    assert.equal(clamped.total, 5284, '夹取后总数仍为种子总量');
    assert.equal(clamped.items.length, 5284, '全量页应返回全部种子行');

    // 常规分页上限行为不变：pageSize=100 仍在限内，不被夹取。
    const regular = await getProducts({ page: 1, pageSize: 100 });
    assert.equal(regular.pageSize, 100, '常规上限内不夹取');
    assert.equal(regular.items.length, 100);
  });
});

test('虚拟模式全量拉取（裁定 3 / AC-4）：page=1 + pageSize≥5284 一次返回全集', async () => {
  await withServer('success', async () => {
    const full = await getProducts({ page: 1, pageSize: PRODUCT_COUNT });
    assert.equal(full.total, PRODUCT_COUNT, '总数 = 生成总量');
    assert.equal(full.items.length, PRODUCT_COUNT, '单页返回全量（虚拟模式契约）');
    assert.equal(full.items[0].id, 'p_001', '锚点保持在首（插入序，无排序）');
    assert.equal(full.items[PRODUCT_COUNT - 1].id, `p_${PRODUCT_COUNT}`, '末行 id 顺延');
  });
});

test('种子确定性（AC-4）：5,284 行纯公式生成、可复现、前 24 条为锚点', async () => {
  // 无随机源：两次 createProductSeed() 必须深等（deterministic generation）。
  const a = createProductSeed();
  const b = createProductSeed();
  assert.equal(a.length, 5284, '生成总量 ≥ 5,000');
  assert.deepEqual(a, b, '同输入两次生成必须完全一致（无随机源）');
  // 前 24 条为精选锚点（既有关键词测试锚点不破）：p_001 = 无线耳机 A01。
  assert.equal(a[0].id, 'p_001');
  assert.equal(a[0].name, '无线耳机 A01');
  assert.equal(a[0].sku, 'SKU-1001');
  assert.equal(a[0].price, 199);
  assert.equal(a[23].id, 'p_024', '第 24 条应为最后一条锚点');
  // 第 25 条起为确定性生成行（SKU-00001 起）。
  assert.equal(a[24].id, 'p_025');
  assert.equal(a[24].sku, 'SKU-00001');
});

test('取消衔接（T09）：service 透传 signal —— 中止归类 cancel，不触发状态钩子', async () => {
  await withServer(
    'success',
    async () => {
      const controller = new globalThis.AbortController();
      const pending = getProducts({ q: 'slow' }, { signal: controller.signal });
      globalThis.setTimeout(() => controller.abort(), 30);
      await assert.rejects(pending, (err) => {
        assert.ok(err instanceof ApiError, '中止必须归一为 ApiError');
        assert.equal(err.kind, 'cancel', '中止必须归类 cancel（不是 timeout/network）');
        assert.equal(err.status, undefined, 'cancel 不携带 HTTP 状态码');
        return true;
      });
    },
    [
      // 延迟端点保证请求在途中被中止
      http.get(`*${PRODUCTS_PATH}`, async () => {
        await delay(500);
        return HttpResponse.json({
          code: 'OK',
          data: { items: [], total: 0, page: 1, pageSize: 10 },
        });
      }),
    ],
  );
});
