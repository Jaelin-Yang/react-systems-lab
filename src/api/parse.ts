import { API_SUCCESS_CODE, type ApiEnvelope } from './types';
import { ApiError } from './errors';

/**
 * 统一响应解析（单一解析点，由响应拦截器调用）：
 *  信封 code 命中成功码返回 data；
 *  非成功码或信封结构不合法 → ApiError(kind='business')，不吞异常。
 */
export function parseEnvelope<T>(body: unknown): T {
  if (!body || typeof body !== 'object' || typeof (body as { code?: unknown }).code !== 'string') {
    throw new ApiError({ kind: 'business', message: 'invalid response envelope', data: body });
  }
  const envelope = body as ApiEnvelope<T>;
  if (envelope.code !== API_SUCCESS_CODE) {
    throw new ApiError({
      kind: 'business',
      message: envelope.message || `business error: ${envelope.code}`,
      code: envelope.code,
      data: envelope.data,
    });
  }
  return envelope.data;
}
