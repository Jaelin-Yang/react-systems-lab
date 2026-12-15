# BETE-25-request-layer — T06–T08 请求层三件套（Spec）

> L3 任务级规格。权威顺序：L1 `PROJECT_PLAN.md` §13 T06/T07/T08 > L2（本任务无 UI 设计依赖）> 本文 > 评论区。
> 与代码同 PR 更新；评论区裁定一行结论 → 回写本文裁定区。

## 背景

- UI-00~08 已合入 main；页面用明确标记的占位数据，数据链路是下一步（T09–T11、T17–T20）。
- 本任务 = T06 MSW 基础设施 + T07 统一 Axios Client + T08 拦截器，批次合并、分阶段提交。

## 目标

请求层三件套就位：Mock 走真实 HTTP、所有请求走统一 Client、横切逻辑走拦截器，为后续 Query/竞态/治理实验提供干净接入点。

## 范围

- **T06**：MSW 配置；dev/test 启动区分；`handlers/` `data/` `scenarios/` 目录；成功/延迟/失败基础响应；环境变量开关；生产默认不启动。
- **T07**：Axios 实例（baseURL/timeout/headers）；统一响应解析；统一错误对象与分类（业务 vs HTTP 边界）；请求配置扩展类型。
- **T08**：请求拦截器 Token 注入扩展点；响应拦截器统一结构；401/403/500 处理；并发 401 防重复触发；错误不泄漏敏感数据。

**非范围**：T09 取消竞态、T10 TanStack Query、T11 治理实验、T12 Providers；页面占位数据改造；登录 UI；除 axios/msw 外新依赖。

## 验收标准（AC）

- [ ] AC-1 MSW：dev Network 可见模拟请求；三目录就位；成功/延迟/失败可切换；env 开关；生产默认不启动。
- [ ] AC-2 隔离：`src/features/` 零命中直接 import mock 文件；Mock 经 HTTP 可被测试复用。
- [ ] AC-3 Client：统一实例发出；配置集中；成功/失败类型显式；取消/超时/网络异常可区分；无 UI 逻辑。
- [ ] AC-4 错误模型：业务/HTTP 边界清晰；结构稳定有类型；不吞异常返回空对象。
- [ ] AC-5 拦截器：Token 注入可扩展；401/403/500 有 Mock 测试；并发 401 单次触发（机制测试）；无敏感数据泄漏（断言）。
- [ ] AC-6 新增测试覆盖分类与状态码路径；`scripts/check.sh` 全绿附真实输出。
- [ ] AC-7 既有 150 测试不破坏；仅新增 axios、msw。

## 裁定（Rulings）

1. （开单暂无，裁决随进度回写此处，每条一行：日期 + 结论）
2. 2026-12-15 依赖声明（T06 首提交）：新增 `msw`（Mock HTTP 基础设施，AC-1/AC-2）与 `axios`（T07 统一 Client，按 issue 要求首提交一并声明安装），除此之外无新依赖。
3. 2026-12-15 Mock 环境开关语义：`VITE_ENABLE_MSW=false` 显式关闭；场景经 `VITE_MSW_SCENARIO=success|delay|failure` 切换（默认 success，非法值回落）；`startMock()` 非 dev 直接返回，生产构建默认不启动。
4. 2026-12-15 AC-2 扫描范围：`src/` 全量（mocks 自身与 `main.tsx` 启动点除外）——`main.tsx` 是唯一授权的 MSW 注册入口，不算页面组件。
5. 2026-12-15 信封定义归属（T07）：`ApiEnvelope` 唯一定义在 `src/api/types.ts`，mocks 以类型方式引用（依赖方向 mocks → api，隔离扫描不受影响）；业务/HTTP 边界 = 2xx 信封非成功码为 business，有 response 的非 2xx 为 http，无 response 分 timeout/network，取消为 cancel。
6. 2026-12-15 拦截器职责（T08）：响应拦截器是信封解析的单一调用点并负责 401/403/500 钩子，`client.request` 只做发送与错误归一；并发 401 用闩锁去重，`resetInterceptorState()` 复位（登录跳转伴随页面导航时状态自然复位）；钩子异常不替换正在上抛的 ApiError。

## 提交节奏

1. `feat(T06): MSW 基础设施 — handlers/data/scenarios + 环境开关`
2. `feat(T07): 统一 Axios Client — 实例/类型/错误分类`
3. `feat(T08): 请求响应拦截器 — Token 注入点 + 状态码处理`
4. `test` 收尾（如需）

## 依赖与风险

- 前置：main（PR #10 页面 + PR #11 协议已合）。
- 风险：MSW service worker 注册与 vite 集成；拦截器全局副作用污染测试（per-test reset）；axios 版本 API 差异。
- 依赖新增：`msw`、`axios`（首个提交声明理由）。
