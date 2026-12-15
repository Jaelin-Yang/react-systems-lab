# Query Key 组织约定

> 代码入口：`src/api/queryKeys.ts`（BETE-26 T10 / AC-5 的注释入口；本文件为 docs 收尾文档）。

## 结构

```
[域, 资源, 变体, ...参数]
```

以商品域为例（`productKeys`）：

| 工厂                       | 产出 Key                       | 用途               |
| -------------------------- | ------------------------------ | ------------------ |
| `productKeys.all`          | `['products']`                 | 整个域的失效基准   |
| `productKeys.lists()`      | `['products', 'list']`         | 所有列表变体的前缀 |
| `productKeys.list(params)` | `['products', 'list', params]` | 单个列表请求       |
| `productKeys.detail(id)`   | `['products', 'detail', id]`   | 单个详情请求       |

## 规则

1. **参数整体进 Key**：搜索、分页等参数对象原样放进 Key——换参数 = 换 Key =
   换缓存条目，旧条目保留、结果互不串（AC-5 的可观察面）。
2. **前缀失效**：`invalidateQueries(productKeys.lists())` 只失效列表变体，
   详情不受波及；`productKeys.all` 仅用于整个域的全量失效。
3. **Key 工厂**：禁止在组件里手写字符串数组——所有 Key 从工厂函数产出，
   结构一致、失效范围可推理。
4. **与 Zustand 分界**：Query Key / 缓存只承载服务端状态；表单草稿、UI 开关
   等客户端状态不进 Key，也不该塞进 QueryClient。

## 示例

```ts
// 换搜索词：换 Key、换缓存条目，旧缓存保留
useProductsQuery({ q, page, pageSize }); // key = productKeys.list(params)

// 变更后只失效列表，详情缓存原样保留
queryClient.invalidateQueries({ queryKey: productKeys.lists() });
```

相关文档：[请求治理概念边界](./request-governance.md)（缓存 / 去重 / 并发限制）。
