/**
 * 零依赖组件渲染助手（node:test + react-dom/server SSR）：
 *  1. 最小 DOM shim —— 让 antd/rc-util 走浏览器分支（matchMedia / document 等）；
 *  2. mock.module('react-dom') 屏蔽 createPortal —— antd Modal/Drawer 等
 *     走 portal 的组件在 SSR 下直接内联渲染，可对真实结构做断言。
 * 需以 `node --experimental-test-module-mocks --import .../register.mjs` 启动。
 */
import { createRequire } from 'node:module';
import { mock } from 'node:test';
import { renderToStaticMarkup } from 'react-dom/server';

// ---------- 最小 DOM shim（须在 antd 求值前生效，故置于模块顶层） ----------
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
// location —— T11 起 simulate.ts 引入 ApiError/shouldRetryQuery（连带 axios），
// 缺了它「window 已定义」的 SSR 测试进程会在 import axios 时直接崩（与 domShim 同修）。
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

// 直接 defineProperty 覆盖，避免读取 Node 实验性 localStorage getter 触发警告
try {
  const store = new Map();
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (key) => (store.has(String(key)) ? store.get(String(key)) : null),
      setItem: (key, value) => {
        store.set(String(key), String(value));
      },
      removeItem: (key) => {
        store.delete(String(key));
      },
      clear: () => store.clear(),
      key: (index) => [...store.keys()][index] ?? null,
      get length() {
        return store.size;
      },
    },
  });
} catch {
  // 已存在不可配置的 localStorage（如启用 --localstorage-file），沿用原实现
}

// ---------- 屏蔽 createPortal：antd 弹层组件内联渲染，SSR 可断言 ----------
const require = createRequire(import.meta.url);
const actualReactDom = require('react-dom');
mock.module('react-dom', {
  exports: {
    ...actualReactDom,
    createPortal: (children) => children,
  },
});

/** 把 React 元素渲染为 HTML 字符串（纯函数，可直接断言）。 */
export function renderToString(element) {
  return renderToStaticMarkup(element);
}
