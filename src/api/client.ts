import axios from 'axios';
import type { ApiRequestConfig } from './types';
import { toApiError } from './errors';
import { setupInterceptors } from './interceptors';
import { mswReady } from './mswGate';

/**
 * 统一 Axios Client（T07 实例 / T08 拦截器）：
 *  - 所有请求从同一实例发出，baseURL / timeout / headers 集中配置；
 *  - 响应拦截器负责信封解析与 401/403/500 横切（见 interceptors.ts）；
 *  - 本层只做发送与错误归一，不写任何页面 UI 逻辑（AC-3）。
 */
export const apiClient = axios.create({
  baseURL: import.meta.env?.VITE_API_BASE_URL ?? '',
  timeout: 10_000,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
});

// 注册 Token 注入 + 统一响应解析 + 状态码处理（T08）
setupInterceptors(apiClient);

// 单一解析点在 parse.ts；此处转出保持调用方导入路径稳定
export { parseEnvelope } from './parse';

/**
 * 统一请求入口：发送 → 错误归一（响应拦截器已解包信封；
 * skipParse=true 时返回原始响应体）。
 *
 * 取消（T09/AC-1）：`config.signal`（AbortSignal）贯穿整个请求生命周期
 * （拦截器 → 传输 → 错误归一），被中止的请求归一为 `ApiError(kind='cancel')`，
 * 与 business/http/timeout/network 严格分型；"新输入取消旧请求"的竞态机制见
 * `abortScope.ts`（`createAbortScope`）。
 *
 * 启动门闩（BETE-28 QA Bug②）：首拉前 await mswReady —— dev 下等 MSW
 * Service Worker 接管后再发，防首拉旁路真实网络；非 dev 该 Promise 已放行。
 */
export async function request<T>(config: ApiRequestConfig): Promise<T> {
  await mswReady;
  try {
    const res = await apiClient.request<unknown>(config);
    return res.data as T;
  } catch (err) {
    throw toApiError(err);
  }
}

export const get = <T>(url: string, config?: ApiRequestConfig): Promise<T> =>
  request<T>({ ...config, method: 'GET', url });

export const post = <T>(url: string, config?: ApiRequestConfig): Promise<T> =>
  request<T>({ ...config, method: 'POST', url });

export const put = <T>(url: string, config?: ApiRequestConfig): Promise<T> =>
  request<T>({ ...config, method: 'PUT', url });

export const patch = <T>(url: string, config?: ApiRequestConfig): Promise<T> =>
  request<T>({ ...config, method: 'PATCH', url });

export const del = <T>(url: string, config?: ApiRequestConfig): Promise<T> =>
  request<T>({ ...config, method: 'DELETE', url });
