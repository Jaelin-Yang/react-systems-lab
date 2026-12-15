# Feature 边界与依赖方向（BETE-27 T13）

`src/features/<name>/` 是业务模块的家。本文成文依赖方向约定，
由 `tests/integration/featureBoundaries.test.mjs` 在 `npm test`（check.sh）里真实执行断言 —— 违反即测试红。

## 依赖方向（单向，禁止反向）

```text
features/<name>  ──→  src/api/        请求与 service
                  ──→  src/components/  通用展示组件
                  ──→  src/hooks/       通用 hooks
                  ──→  src/theme/、src/styles/  主题与样式

src/components/  ──✗→  src/features/   公共组件不反向依赖业务
src/api/         ──✗→  src/features/   数据层不依赖 UI 层
src/hooks/       ──✗→  src/features/   通用层不依赖业务

features/<a>     ──✗→  features/<b>    feature 之间互不 import（含页面/组件/hooks）
```

- **feature 之间共享的逻辑不上提不复制**：放 `src/components/`（展示）或 `src/hooks/`（行为），
  由两个 feature 各自单向引用。
- **唯一允许 import features 的地方是组装层**：`src/app/router/index.tsx`（把页面挂上路由）
  与 `src/app/providers/`（Provider 组合）。`src/main.tsx` 同理只组合 `app/`。
- `src/stores/`（T14 起，Zustand 全局状态）与 `src/mocks/`：features 可单向引用 stores；
  mocks 只允许 `src/mocks` 自身与唯一启动点 `src/app/providers/initMsw.ts` 触碰
  （另有 `tests/mocks/isolation.test.mjs` 断言）。

## feature 内部组织（渐进式）

- 页面：`<Name>Page.tsx`；视图与业务组件与页面共置在 `src/features/<name>/` 根下
  （已共置的不为分目录而分目录）。
- **明显属于 hooks / types 桶的文件**放 `src/features/<name>/hooks/`、`src/features/<name>/types/`
  （例：`products/hooks/queries.ts`，T13 已 `git mv` 归位）。
  只移动确实属于桶的文件，不重写内容、不重命名导出。
- 仅被一个 feature 使用的列定义、占位数据等保持共置；被两个以上 feature 需要时才上提。

## 循环依赖检查

`tests/integration/featureBoundaries.test.mjs` 对 `src/**/*.ts(x)` 构建 import 图并做环检测，
同时断言：公共层（components/api/hooks）零反向引用 features、feature 间零互引、本文档存在。
命令即 `npm test`（`bash scripts/check.sh` 的 test 阶段），随每次提交真实执行。
