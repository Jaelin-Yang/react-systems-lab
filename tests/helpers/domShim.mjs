/**
 * 最小 DOM shim：让 react-dom/client（createRoot）在 node 下可挂载根节点。
 *  - 仅供 renderHook.mjs 使用；必须在 react-dom 求值前生效 ——
 *    ESM 按 import 声明顺序求值，renderHook.mjs 将本模块放在 react-dom 之前；
 *  - 比 render.mjs 的 shim 更小：不含 antd/portal 相关补丁（hooks 测试不渲染
 *    antd 组件；antd SSR 测试走 render.mjs），两者独立演进，互不耦合。
 */
function makeElement(tagName) {
  const upper = tagName.toUpperCase();
  return {
    nodeType: 1,
    nodeName: upper,
    tagName: upper,
    namespaceURI: 'http://www.w3.org/1999/xhtml',
    ownerDocument: null,
    style: {},
    children: [],
    childNodes: [],
    attributes: {},
    textContent: '',
    appendChild(child) {
      this.children.push(child);
      this.childNodes.push(child);
      return child;
    },
    removeChild(child) {
      const index = this.children.indexOf(child);
      if (index >= 0) this.children.splice(index, 1);
      return child;
    },
    insertBefore(child) {
      this.appendChild(child);
      return child;
    },
    setAttribute(name, value) {
      this.attributes[name] = String(value);
    },
    getAttribute(name) {
      return this.attributes[name] ?? null;
    },
    removeAttribute(name) {
      delete this.attributes[name];
    },
    querySelectorAll() {
      return [];
    },
    querySelector() {
      return null;
    },
    addEventListener() {},
    removeEventListener() {},
    contains() {
      return false;
    },
    getBoundingClientRect() {
      return { top: 0, right: 0, bottom: 0, left: 0, width: 0, height: 0, x: 0, y: 0 };
    },
  };
}

const documentShim = {
  nodeType: 9,
  nodeName: '#document',
  createElement: (tagName) => {
    const el = makeElement(tagName);
    el.ownerDocument = documentShim;
    return el;
  },
  createElementNS: (_namespace, tagName) => {
    const el = makeElement(tagName);
    el.ownerDocument = documentShim;
    return el;
  },
  createTextNode: (data) => ({ nodeType: 3, nodeName: '#text', textContent: data, data }),
  createComment: (data) => ({ nodeType: 8, nodeName: '#comment', textContent: data, data }),
  documentElement: null,
  head: null,
  body: null,
  querySelectorAll: () => [],
  querySelector: () => null,
  getElementById: () => null,
  addEventListener() {},
  removeEventListener() {},
  defaultView: null,
};
documentShim.documentElement = makeElement('html');
documentShim.head = makeElement('head');
documentShim.body = makeElement('body');
for (const node of [documentShim.documentElement, documentShim.head, documentShim.body]) {
  node.ownerDocument = documentShim;
}

if (!globalThis.document) globalThis.document = documentShim;
if (!globalThis.window) {
  Object.defineProperty(globalThis, 'window', {
    value: globalThis,
    configurable: true,
    writable: true,
  });
}
documentShim.defaultView = globalThis;

// axios 在模块求值时读 window.location.href（hasBrowserEnv 分支），node 下没有
// location —— 缺了它「window 已定义」的测试进程会在 import axios 时直接崩。
// 值取 axios 自己的 node 回落值，与 apiClient baseURL 惯例一致。
if (!globalThis.location) {
  Object.defineProperty(globalThis, 'location', {
    value: { href: 'http://localhost' },
    configurable: true,
    writable: true,
  });
}

if (typeof globalThis.matchMedia !== 'function') {
  globalThis.matchMedia = (query) => ({
    matches: false,
    media: query,
    onchange: null,
    addEventListener() {},
    removeEventListener() {},
    addListener() {},
    removeListener() {},
    dispatchEvent: () => false,
  });
}

if (typeof globalThis.getComputedStyle !== 'function') {
  globalThis.getComputedStyle = () => ({ getPropertyValue: () => '' });
}

// react-dom 提交前阶段会做 `element instanceof window.HTMLIFrameElement`
// （焦点深查循环）。node 没有这个全局类 → instanceof 右侧 undefined 直接
// TypeError。补一个空类：shim 元素永远不是 iframe，循环立即退出。
if (typeof globalThis.HTMLIFrameElement !== 'function') {
  globalThis.HTMLIFrameElement = class HTMLIFrameElement {};
}
