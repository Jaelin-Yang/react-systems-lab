/**
 * BETE-31 T23（AC-3）：筛选/输入链路 —— 先测后改。
 * 运行：npm test（node --test，Node 内置测试运行器，零新增依赖）。
 *
 * 测量对象：键击 → `setKeywordInput` → 父级重渲染 → 虚拟列表以相同 props
 * 重建元素。链路事实（源码断言见第 3 例）：
 *  - 筛选/排序在服务端完成（keyword/category/status 进 Query Key → MSW HTTP），
 *    客户端无 O(n) 过滤/排序计算 —— `useDeferredValue` 没有可延迟的昂贵派生值；
 *  - `keywordInput` 只喂受控 Input 的 value，列表消费的是 Query 数据
 *    （防抖 300ms 后才变），键击期间列表 props 引用不变。
 * 唯一候选工作 = 键击引发的虚拟列表窗口行重建。先测后改：前两例成对实测
 * （优化前每次键击全量重建 vs memo 后 0 行），按实测收益在源码默认导出
 * 应用 memo(VirtualProductList)（命名导出保留未 memo 实现作对照）。
 *
 * 计数手法（同 T22）：mock.module 把 `productColumns` 的 `renderNameCell`
 * 换成计数代理（每次渲染一行调用一次），委托真实实现 ——
 * 代理计数 == 窗口内重建的行数。Profiler 只做 commit 同步与耗时诊断
 * （裁定 4：不进断言）。
 *
 * domShim 下挂载 VirtualProductList 需补的浏览器 API（仅本测试进程）：
 * 高度策略 effect 用 window.scrollY/innerHeight、el.style.setProperty、
 * ResizeObserver；TanStack Virtual 内部也依赖 ResizeObserver。
 */
import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { URL } from 'node:url';
import { createElement, Profiler, useState } from 'react';
// renderHook 先于 react-dom/client 求值：domShim 先于 createRoot 生效
import { waitFor } from '../helpers/renderHook.mjs';
import { createRoot } from 'react-dom/client';
import { createProductSeed, PRODUCT_COUNT } from '@/mocks/data/products';

// ── domShim 缺失的浏览器 API（必须在挂载前就位）────────────────────
globalThis.scrollY = 0;
globalThis.innerHeight = 800;
if (typeof globalThis.ResizeObserver !== 'function') {
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
}
// window === globalThis（domShim），Node 全局没有 EventTarget 方法；
// 高度策略 effect 挂/卸 resize 监听。
if (typeof globalThis.addEventListener !== 'function') {
  globalThis.addEventListener = () => {};
  globalThis.removeEventListener = () => {};
}
{
  // shim 元素的 style 是普通对象，补 setProperty（高度策略 effect 直调）。
  const origCreate = globalThis.document.createElement.bind(globalThis.document);
  globalThis.document.createElement = (tagName) => {
    const el = origCreate(tagName);
    if (el.style && typeof el.style.setProperty !== 'function') {
      el.style.setProperty = () => {};
    }
    return el;
  };
}

// ── 计数代理：mock 须先于被测模块首次求值 ────────────────────────────
let nameCellRenders = 0; // renderNameCell 代理 == 虚拟列表重建的行数
const realColumns = await import('@/features/products/productColumns');
const proxiedColumns = {};
for (const [key, value] of Object.entries(realColumns)) {
  if (key === 'renderNameCell' && typeof value === 'function') {
    proxiedColumns[key] = (...args) => {
      nameCellRenders += 1;
      return value(...args);
    };
  } else {
    proxiedColumns[key] = value;
  }
}
mock.module('@/features/products/productColumns', { exports: proxiedColumns });

const { default: VirtualProductListMemo, VirtualProductList: VirtualProductListPlain } =
  await import('@/features/products/VirtualProductList');

const PRODUCTS = createProductSeed(); // 5,284 行确定性种子（与 MSW 同源口径）
const noop = () => {};

/** 一次父级更新 = 一次键击（列表 props 全程不变）。 */
const UPDATES = 5;

/**
 * 父级驱动器：模拟 ProductsPage —— 键击 setKeywordInput 触发父重渲染，
 * 每次创建新的 VirtualProductList 元素（props 相同）。Profiler 做
 * commit 同步 + 耗时诊断（不进断言）。
 */
function mountDriver(makeTree) {
  const container = globalThis.document.createElement('div');
  const root = createRoot(container);
  const state = { commits: 0, durations: [] };
  let setTick;
  let tickSeq = 0; // 单调递增：多次 update(1) 也互异（同值 setState 会 React bailout）
  function Driver() {
    const [tick, force] = useState(0);
    setTick = force;
    return createElement(
      Profiler,
      {
        id: 't23',
        onRender: (_id, _phase, actualDuration) => {
          state.commits += 1;
          state.durations.push(actualDuration);
        },
      },
      makeTree(tick),
    );
  }
  root.render(createElement(Driver));
  return {
    state,
    async ready() {
      await waitFor(() => state.commits >= 1 && setTick !== undefined, { message: '挂载 commit' });
    },
    async update(times) {
      for (let i = 1; i <= times; i++) {
        const target = state.commits + 1;
        tickSeq += 1;
        setTick(tickSeq);
        await waitFor(() => state.commits >= target, { message: `第 ${i} 次键击 commit` });
      }
    },
    unmount() {
      root.unmount();
    },
  };
}

function logDurations(label, state) {
  const seq = state.durations.map((d) => d.toFixed(3)).join(', ');
  globalThis.console.log(`[T23][${label}] Profiler actualDuration（dev，ms）: [${seq}]`);
}

function makeListProps() {
  return { products: PRODUCTS, isMobile: false, onDetail: noop };
}

test('T23 AC-3 测量: 键击 → 虚拟列表窗口行重建（优化前基线：命名导出，每次键击全量重建）', async () => {
  nameCellRenders = 0;
  const driver = mountDriver(() => createElement(VirtualProductListPlain, makeListProps()));
  try {
    await driver.ready();
    // 等挂载窗口收敛（首帧 initialRect 窗口 → virtualizer 测量后收敛为稳定窗口）
    let prev = -1;
    await waitFor(
      () => {
        const cur = nameCellRenders;
        const stable = cur === prev;
        prev = cur;
        return stable && cur > 0;
      },
      { message: '挂载窗口稳定' },
    );
    const mountRows = nameCellRenders;
    const deltas = [];
    for (let i = 1; i <= UPDATES; i++) {
      const before = nameCellRenders;
      await driver.update(1);
      deltas.push(nameCellRenders - before);
    }
    const windowRows = deltas[0];
    assert.ok(windowRows > 0, '键击应重建视口窗口行（现状：列表随父级每次键击重渲染）');
    assert.ok(
      deltas.every((d) => d === windowRows),
      `现状：每次键击全量重建同一窗口，期望每键 ${windowRows} 行，实际 [${deltas.join(', ')}]`,
    );
    globalThis.console.log(
      `[T23][键击链路 现状] 数据量 ${PRODUCT_COUNT} 行，收敛窗口 ${windowRows} 行/键击，` +
        `${UPDATES} 次键击共重建 ${deltas.reduce((a, b) => a + b, 0)} 行（挂载累计 ${mountRows} 行）`,
    );
    logDurations('键击链路 现状', driver.state);
  } finally {
    driver.unmount();
  }
});

test('T23 AC-3 测量: memo(VirtualProductList) 优化后 —— props 不变时键击 0 行重建', async () => {
  nameCellRenders = 0;
  const driver = mountDriver(() => createElement(VirtualProductListMemo, makeListProps()));
  try {
    await driver.ready();
    // 与基线同口径：等挂载窗口收敛后再开始计键击增量
    let prev = -1;
    await waitFor(
      () => {
        const cur = nameCellRenders;
        const stable = cur === prev;
        prev = cur;
        return stable && cur > 0;
      },
      { message: '挂载窗口稳定' },
    );
    const settled = nameCellRenders;
    await driver.update(UPDATES);
    const delta = nameCellRenders - settled;
    assert.equal(
      delta,
      0,
      `memo 后键击期间 props 引用不变应 bailout，期望 0 行重建，实际 ${delta} 行`,
    );
    logDurations('键击链路 memo 对照', driver.state);
  } finally {
    driver.unmount();
  }
});

test('T23 AC-3: 筛选链路架构断言 —— 服务端过滤 + 输入态不喂列表（useDeferredValue 无可延迟派生值）', () => {
  const page = readFileSync(
    new URL('../../src/features/products/ProductsPage.tsx', import.meta.url),
    'utf8',
  );
  // 筛选参数整体进 Query Key → 服务端（MSW）过滤，客户端零 O(n) 计算
  assert.match(page, /const listParams = useMemo</, 'listParams 应走 useMemo 组装 Query Key');
  assert.match(page, /q: keyword\.trim\(\)/, '搜索词应作为服务端查询参数 q 下发');
  // 输入态只喂受控 Input（onKeywordChange={setKeywordInput}），列表消费 Query 数据
  assert.ok(
    page.includes('onKeywordChange={setKeywordInput}'),
    '键击只更新 keywordInput（受控回显），不直接驱动列表',
  );
  // 300ms 防抖：键击期间 keyword（Query Key 成员）不变 → products 引用不变
  assert.match(page, /SEARCH_DEBOUNCE_MS = 300/, '搜索防抖 300ms 应在位');
  // 全 src 无 useDeferredValue：没有可延迟的客户端派生计算（结论依据）
  const srcFiles = [
    'src/features/products/ProductsPage.tsx',
    'src/features/users/UsersPage.tsx',
    'src/features/products/ProductsView.tsx',
    'src/features/users/UsersView.tsx',
  ];
  for (const file of srcFiles) {
    const source = readFileSync(new URL(`../../${file}`, import.meta.url), 'utf8');
    assert.ok(
      !source.includes('useDeferredValue'),
      `${file} 不应出现 useDeferredValue（客户端无 O(n) 筛选/排序可延迟）`,
    );
  }
});
