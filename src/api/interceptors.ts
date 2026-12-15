import type { AxiosInstance, AxiosResponse } from 'axios';
import { ApiError, toApiError } from './errors';
import { parseEnvelope } from './parse';
import type { ApiRequestConfig } from './types';

/** Token 注入扩展点：会话层注入 token 来源，Client 不关心其存储方式。 */
export type TokenProvider = () => string | null | undefined | Promise<string | null | undefined>;

/** 状态码钩子（注册方自行决定同步/异步行为）。 */
export type StatusHandler = () => void;

let tokenProvider: TokenProvider = () => null;
let onUnauthorized: StatusHandler | null = null;
let onForbidden: StatusHandler | null = null;
let onServerError: ((status: number) => void) | null = null;

/** 并发 401 去重闩锁：首个 401 触发后置位，收到任一 2xx 或复位前不再触发。 */
let unauthorizedLatch = false;

export function setTokenProvider(provider: TokenProvider): void {
  tokenProvider = provider;
}

export function setUnauthorizedHandler(handler: StatusHandler | null): void {
  onUnauthorized = handler;
}

export function setForbiddenHandler(handler: StatusHandler | null): void {
  onForbidden = handler;
}

export function setServerErrorHandler(handler: ((status: number) => void) | null): void {
  onServerError = handler;
}

/**
 * 复位扩展点与闩锁（per-test reset / 登出调用）：
 * 拦截器是模块级全局副作用，测试必须逐例复位以防互相污染。
 */
export function resetInterceptorState(): void {
  tokenProvider = () => null;
  onUnauthorized = null;
  onForbidden = null;
  onServerError = null;
  unauthorizedLatch = false;
}

function notify(fn: ((...args: number[]) => void) | null | undefined, ...args: number[]): void {
  try {
    fn?.(...args);
  } catch (err) {
    // 钩子异常不替换正在上抛的 ApiError（401/403/500 仍会到达调用方）；
    // dev 环境留一条诊断（只带 err.message，不含敏感数据）
    if (import.meta.env?.DEV) {
      console.warn('[api] status hook error:', err instanceof Error ? err.message : String(err));
    }
  }
}

function triggerUnauthorized(): void {
  if (unauthorizedLatch) return;
  unauthorizedLatch = true;
  notify(onUnauthorized);
}

/**
 * 注册到统一 Client：
 *  - 请求拦截器：Token 注入（请求配置 skipAuth=true 可跳过）；tokenProvider
 *    抛出/拒绝 → ApiError(kind='token')，保证调用方拿到稳定错误对象（AC-4）；
 *  - 响应拦截器：统一信封解析（单一解析点）+ 401/403/500 状态码横切；
 *    任一 2xx 响应复位 401 闩锁（SPA 无整页导航，成功响应即代表会话恢复）。
 * 无 UI 逻辑：跳转/提示由注册的钩子负责。
 */
export function setupInterceptors(client: AxiosInstance): void {
  client.interceptors.request.use(async (config) => {
    let token: string | null | undefined;
    try {
      token = await tokenProvider();
    } catch (err) {
      throw new ApiError({ kind: 'token', message: 'token provider failed', cause: err });
    }
    if (token && !(config as ApiRequestConfig).skipAuth) {
      config.headers.set('Authorization', `Bearer ${token}`);
    }
    return config;
  });

  client.interceptors.response.use(
    (response: AxiosResponse<unknown>) => {
      // 任一 2xx 到达 → 会话可用，复位 401 闩锁，让下一次会话过期仍能触发钩子
      unauthorizedLatch = false;
      const config = response.config as ApiRequestConfig;
      if (config.skipParse) return response;
      response.data = parseEnvelope<unknown>(response.data);
      return response;
    },
    (error) => {
      const apiError = toApiError(error);
      if (apiError.kind === 'http') {
        if (apiError.status === 401) {
          triggerUnauthorized();
        } else if (apiError.status === 403) {
          notify(onForbidden);
        } else if (apiError.status !== undefined && apiError.status >= 500) {
          notify(onServerError, apiError.status);
        }
      }
      return Promise.reject(apiError);
    },
  );
}
