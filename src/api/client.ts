import axios, { type AxiosResponse } from 'axios';
import { API_SUCCESS_CODE, type ApiEnvelope, type ApiRequestConfig } from './types';
import { ApiError, toApiError } from './errors';

/**
 * 统一 Axios Client（T07）：
 *  - 所有请求从同一实例发出，baseURL / timeout / headers 集中配置；
 *  - 统一信封解析：成功返回 data，失败抛 ApiError（结构稳定、带类型）；
 *  - 业务错误与 HTTP 错误边界清晰，取消 / 超时 / 网络可区分；
 *  - 不写入任何页面 UI 逻辑（AC-3）。
 */
export const apiClient = axios.create({
  baseURL: import.meta.env?.VITE_API_BASE_URL ?? '',
  timeout: 10_000,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
});

/**
 * 统一响应解析：信封 code 命中成功码返回 data；
 * 非成功码或信封结构不合法 → ApiError(kind='business')，不吞异常。
 */
export function parseEnvelope<T>(body: ApiEnvelope<T>): T {
  if (!body || typeof body !== 'object' || typeof body.code !== 'string') {
    throw new ApiError({ kind: 'business', message: 'invalid response envelope', data: body });
  }
  if (body.code !== API_SUCCESS_CODE) {
    throw new ApiError({
      kind: 'business',
      message: body.message || `business error: ${body.code}`,
      code: body.code,
      data: body.data,
    });
  }
  return body.data;
}

/** 统一请求入口：发送 → 错误分类 → 信封解析。 */
export async function request<T>(config: ApiRequestConfig): Promise<T> {
  let res: AxiosResponse<unknown>;
  try {
    res = await apiClient.request<unknown>(config);
  } catch (err) {
    throw toApiError(err);
  }
  if (config.skipParse) return res.data as T;
  try {
    return parseEnvelope<T>(res.data as ApiEnvelope<T>);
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
