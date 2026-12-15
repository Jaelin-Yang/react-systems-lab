import { delay, http, HttpResponse } from 'msw';
import { healthData, type HealthPayload } from '../data/health';
import type { Scenario } from '../scenarios';

export const HEALTH_PATH = '/api/health';

/** delay 场景的响应延迟（毫秒），测试断言下限基于此值。 */
export const HEALTH_DELAY_MS = 600;

/** 统一响应信封（T07 Client 将按此结构做统一解析）。 */
export interface ApiEnvelope<T> {
  code: string;
  message?: string;
  data: T;
}

/**
 * 按场景生成 /api/health handler：
 *  - success：立即 200 + 数据；
 *  - delay：延迟 HEALTH_DELAY_MS 后 200 + 数据；
 *  - failure：立即 500 + 错误信封（不携带堆栈等敏感信息）。
 */
export function createHealthHandler(scenario: Scenario) {
  // `*` 前缀通配 origin：node（无 location）与浏览器下同一 handler 均可匹配
  return http.get(`*${HEALTH_PATH}`, async () => {
    if (scenario === 'failure') {
      return HttpResponse.json<ApiEnvelope<HealthPayload | null>>(
        { code: 'MOCK_INTERNAL_ERROR', message: 'mock failure scenario', data: null },
        { status: 500 },
      );
    }
    if (scenario === 'delay') {
      await delay(HEALTH_DELAY_MS);
    }
    return HttpResponse.json<ApiEnvelope<HealthPayload | null>>({ code: 'OK', data: healthData });
  });
}
