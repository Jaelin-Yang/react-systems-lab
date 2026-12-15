/**
 * 零依赖 hooks 渲染助手（node:test + react-dom/client createRoot + domShim）：
 * 与 render.mjs（SSR，effect 不执行）互补 —— 这里 effect 真实执行，
 * 可测 useQuery/useMutation 的拉取、失效重拉与缓存编排（T10 AC-4/AC-5）。
 *
 * 用法：
 *   const view = renderHook((props) => useProductsQuery(props), { wrapper });
 *   view.render({ q: '耳机' });          // 换 props → 换 Key
 *   await waitFor(() => view.result.current?.data);
 *   view.unmount();
 *
 * 注意：domShim 必须先于 react-dom/client 求值（本文件 import 顺序已保证）。
 */
import './domShim.mjs';
import { createElement } from 'react';
import { createRoot } from 'react-dom/client';

/**
 * 渲染一个调用 hook 的组件：result.current 恒为最近一次渲染的 hook 返回值。
 * @param {(props: any) => any} hookFn 被测 hook（每次渲染调用，须无条件调用）
 * @param {{ wrapper?: (props: { children: any }) => any, initialProps?: any }} [options]
 *   wrapper：外层 Provider 包装；initialProps：首次渲染的 props（缺省为 undefined）
 */
export function renderHook(hookFn, { wrapper, initialProps } = {}) {
  const container = globalThis.document.createElement('div');
  const result = { current: undefined };
  let props;

  function Harness() {
    result.current = hookFn(props);
    return null;
  }

  // 每次 render 必须新建 element：同一引用会让 React 跳过重渲染（bailout），
  // props 闭包更新就不会被观察到。
  function render(nextProps) {
    props = nextProps;
    const tree = createElement(Harness);
    root.render(wrapper ? createElement(wrapper, null, tree) : tree);
  }
  const root = createRoot(container);
  render(initialProps);

  return {
    result,
    render,
    unmount: () => root.unmount(),
  };
}

/**
 * 轮询等待条件成立（effect / 网络 / 重渲染后的断言入口）。
 * 超时前最后一次执行若抛错会原样上抛（暴露真实失败原因）。
 */
export async function waitFor(predicate, { timeout = 5000, interval = 10, message = '条件' } = {}) {
  const start = Date.now();
  for (;;) {
    let value;
    try {
      value = predicate();
    } catch {
      value = undefined; // 首帧数据未就绪（如 result.current 尚为 undefined）→ 继续轮询
    }
    if (value) return value;
    if (Date.now() - start >= timeout) {
      const final = predicate(); // 抛出真实错误 / 返回最终值
      if (final) return final;
      throw new Error(`waitFor 超时（${timeout}ms）：${message}`);
    }
    await new Promise((resolve) => globalThis.setTimeout(resolve, interval));
  }
}
