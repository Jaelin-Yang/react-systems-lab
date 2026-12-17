# 架构说明

> 面向新读者的架构总览（BETE-34 T32）：分层、启动链路、请求链路、状态分工、路由与分包。
> 本文只讲「怎么拼起来的」；逐条约定的规则与出处见文末「相关文档」，细节不在此重复。

## 分层总览

```text
main.tsx（唯一组合点：StrictMode + AppProviders，不堆业务）
 └─ AppProviders（src/app/providers）
      ├─ ConfigProvider（antd 主题/locale 唯一来源）
      ├─ QueryClientProvider（服务端缓存单例）
      ├─ StartupErrorBoundary（启动期渲染异常 → 清晰报错，不白屏）
      └─ RouterProvider（src/app/router，basename 取 BASE_URL）
           ├─ initDevMsw()：MSW 启动（模块求值即发起，渲染前 fire-and-forget）
           └─ ShellLayout（Sidebar / Header / Outlet）
                └─ 页面 src/features/<name>：Page 容器 → hooks/queries → api service
                     └─ src/api/client（Axios 单例：mswReady 门闩 → 拦截器信封/错误归一）
                          └─ MSW Service Worker（dev / Demo 演示）或真实网络
```

依赖方向**单向**：`app`（组装层）→ `features` → `api` / `components` / `hooks` / `theme` / `styles`；
公共层不反向引用 features，feature 之间互不 import。该约定由
`tests/integration/featureBoundaries.test.mjs` 在每次 `npm test` 中真实断言（违反即测试红），
详见 [feature-boundaries.md](./feature-boundaries.md)。

## 启动链路

1. `src/main.tsx` 只做组合：`createRoot(...).render(<StrictMode><AppProviders router={router} /></StrictMode>)`。
2. `AppProviders` 模块求值即调用 `initDevMsw()`（与迁移前 main.tsx 同时机）：
   - dev 默认启动；`VITE_ENABLE_MSW=true` 时生产构建（GitHub Pages Demo）同样启动（裁定 3a）；
   - `startMock()` 完成（含失败兜底）后经 `.finally(releaseMswReady())` 放行 `mswReady` 门闩；
   - 门闩只 resolve 不 reject：启动失败也放行，接口回退真实请求，应用不被 Mock 卡死。
3. Provider 顺序（外 → 内）与理由见 `AppProviders.tsx` 注释：主题统一 → 缓存单例 → 启动兜底 → 路由树。

## 请求链路（一次列表加载）

```text
页面 useQuery({ queryKey: productKeys.list(params), queryFn })
  → src/features/<name>/hooks/queries.ts（Query 接线）
  → src/api/products.ts（service：拼 URL / 类型）
  → get() → client.request()：await mswReady → axios 实例 → 拦截器
       → MSW handler（dev/Demo）或真实 HTTP
  → 拦截器解析信封 { code, message?, data } → 返回 data 入缓存
失败 → ApiError（business/http/token/timeout/network/cancel 六型）→ 页面 ErrorState 重试
```

- **Query Client 策略显式写死**（`src/api/queryClient.ts`）：`staleTime` 30s、`gcTime` 5min、
  按 `ApiError` 错误型判定重试（4xx 不重试、5xx/network/timeout 退避重试，封顶 8s）——
  不依赖库的隐式默认。注释即各值的理由。
- **Query Key 约定**（`src/api/queryKeys.ts`）：`[域, 资源, 变体, ...参数]`，参数对象整体进 Key；
  失效一律用前缀边界。详见 [query-key-convention.md](./query-key-convention.md)。
- **请求治理**（去重 / 并发限制 / 指标）见 [request-governance.md](./request-governance.md)。

## 状态分工（CLAUDE.md 规则 13，两类状态不混写）

| 类别           | 归属                                  | 例子                                         |
| -------------- | ------------------------------------- | -------------------------------------------- |
| 服务端状态     | TanStack Query（`src/api` + queries） | 列表、详情、Dashboard 统计、CRUD 回包        |
| 客户端 UI 偏好 | Zustand `src/stores/prefsStore.ts`    | 侧栏折叠、主题占位、表格密度（persist 三键） |
| 表单本地状态   | React Hook Form + Zod                 | 设置页偏好表单、用户表单校验                 |

反向混写由 `tests/integration/prefsStore.test.mjs` 双向 grep 断言；持久化的直接
localStorage 读写只存在于 `prefsStore.ts` 一处（适配器拆写 legacy 三键）。

## Mock 边界

- 业务数据**只经 MSW HTTP 暴露**，页面/业务代码禁止直接 import `src/mocks/data/`（CLAUDE.md 规则 12），
  由 `tests/mocks/isolation.test.mjs` 断言。
- 唯一启动点 `src/app/providers/initMsw.ts`；handlers 只被 `src/mocks` 自身与该启动点触碰。
- 开关与生产演示口径（裁定 3a）：dev 默认开、`VITE_ENABLE_MSW=false` 任何环境关、
  `VITE_ENABLE_MSW=true` 生产显式开（`deploy.yml` 注入，mock 数据随包公开、无密钥）。
- 测试复用同一套 handlers：node 侧 `createMockServer(scenario)`（`src/mocks/server.ts`）拦截真实 HTTP。

## 路由与代码分割

- `createBrowserRouter(routes, { basename })`，`basename` 取 `import.meta.env.BASE_URL` 去尾斜杠：
  dev 为 `/`（行为不变）；GitHub Pages 子路径部署为 `/react-systems-lab`（裁定 2a）。
- 五个业务页 + 404 共用 Shell，`/tokens` 独立于 Shell；页面全部 `React.lazy` 分包
  （路由级切割，`tests/app/code-splitting.test.mjs` 白盒断言）。
- 子路径 SPA fallback：GitHub Pages 无服务器重写，`vite.config.ts` 的 `spa-404-fallback`
  构建插件把 `index.html` 复制为 `404.html`（资源引用为绝对子路径，任意深度可加载），
  再由 Router basename 归位。
- 构建分析仅 `ANALYZE=1` 时启用（默认零副作用），见 [performance-report.md](./performance-report.md)。

## 目录职责

| 目录              | 职责                                                                                |
| ----------------- | ----------------------------------------------------------------------------------- |
| `src/app/`        | 组装层：布局（ShellLayout）、路由、providers（Provider 组合 / MSW 启动 / 启动兜底） |
| `src/api/`        | 请求层：Axios 单例、拦截器、错误模型、Query Client/Key、各资源 service              |
| `src/features/`   | 业务页面（dashboard / users / products / playground / settings）                    |
| `src/components/` | 跨页面共享展示组件（13 个，不依赖任何 feature）                                     |
| `src/hooks/`      | 通用 hooks                                                                          |
| `src/mocks/`      | MSW：handlers / data / scenarios / server（仅经 HTTP 暴露）                         |
| `src/stores/`     | Zustand 全局偏好 store（prefsStore）                                                |
| `src/styles/`     | 全局样式与设计 token（tokens.css / global.css）                                     |
| `src/theme/`      | Ant Design 主题配置                                                                 |
| `tests/`          | 测试（node:test，分层见 [testing.md](./testing.md)）                                |
| `docs/`           | 设计规范、工程约定、性能报告与各任务 spec                                           |
| `scripts/`        | `check.sh` 统一门禁、主题校验、截图采集等运维脚本                                   |

## 相关文档

- [feature-boundaries.md](./feature-boundaries.md) — Feature 边界与依赖方向（测试强制）
- [request-governance.md](./request-governance.md) — 请求治理：缓存 / 去重 / 并发限制三方区分
- [query-key-convention.md](./query-key-convention.md) — Query Key 组织与失效约定
- [performance-report.md](./performance-report.md) — 性能报告与构建分析
- [testing.md](./testing.md) — 测试分层、运行方式与浏览器套件
- 根目录 [README.md](../README.md) — 「请求层与 Mock」「架构概览」速查版
