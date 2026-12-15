import axios, { type AxiosError } from 'axios';

/**
 * 错误分类（业务 / HTTP 边界）：
 *  - business：2xx + 信封 code 非成功码（服务端业务拒绝）；
 *  - http：请求到达服务端但状态码非 2xx；
 *  - token：Token 注入扩展点（tokenProvider）抛出异常，请求未发出；
 *  - timeout / network / cancel：传输层，请求未得到业务响应。
 */
export type ApiErrorKind = 'business' | 'http' | 'token' | 'timeout' | 'network' | 'cancel';

export interface ApiErrorInit {
  kind: ApiErrorKind;
  message: string;
  code?: string;
  status?: number;
  data?: unknown;
  cause?: unknown;
}

/**
 * 统一错误对象：结构稳定、字段带类型；不吞异常 —— 原始错误保留在 cause。
 * 不含任何 UI 逻辑（跳转 / 提示 / 状态更新由上层处理）。
 */
export class ApiError extends Error {
  readonly kind: ApiErrorKind;
  /** 业务错误码（信封 code）或 axios 错误码（ECONNABORTED 等）。 */
  readonly code?: string;
  /** HTTP 状态码，仅 kind=http 时存在。 */
  readonly status?: number;
  /** 业务错误携带的数据（http 错误附带信封 data，如有）。 */
  readonly data?: unknown;
  /** 原始错误（AxiosError 或上层抛出的异常），保证可追溯。 */
  readonly cause?: unknown;

  constructor(init: ApiErrorInit) {
    super(init.message);
    this.name = 'ApiError';
    this.kind = init.kind;
    this.code = init.code;
    this.status = init.status;
    this.data = init.data;
    this.cause = init.cause;
  }
}

/** 从 HTTP 错误响应中提取信封提示（仅 string 字段，不透传任意 body）。 */
function envelopeHint(
  err: AxiosError,
): { code?: string; message?: string; data?: unknown } | undefined {
  const body = err.response?.data;
  if (!body || typeof body !== 'object') return undefined;
  const record = body as { code?: unknown; message?: unknown; data?: unknown };
  return {
    code: typeof record.code === 'string' ? record.code : undefined,
    message: typeof record.message === 'string' ? record.message : undefined,
    data: record.data,
  };
}

/**
 * AxiosError → ApiError 分类：
 *  取消 / 超时 / 网络（无 response）/ HTTP（有 response）四类传输错误可区分；
 *  非 Axios 错误原样上抛，不吞。
 */
export function toApiError(err: unknown): ApiError {
  if (err instanceof ApiError) return err;

  if (axios.isAxiosError(err)) {
    if (axios.isCancel(err)) {
      return new ApiError({ kind: 'cancel', message: 'request canceled', cause: err });
    }
    if (err.code === 'ECONNABORTED' || err.code === 'ETIMEDOUT') {
      return new ApiError({
        kind: 'timeout',
        message: 'request timeout',
        code: err.code,
        cause: err,
      });
    }
    if (!err.response) {
      return new ApiError({
        kind: 'network',
        message: err.message || 'network error',
        code: err.code,
        cause: err,
      });
    }
    const hint = envelopeHint(err);
    return new ApiError({
      kind: 'http',
      message: hint?.message || `http error ${err.response.status}`,
      code: hint?.code,
      status: err.response.status,
      data: hint?.data,
      cause: err,
    });
  }

  throw err;
}
