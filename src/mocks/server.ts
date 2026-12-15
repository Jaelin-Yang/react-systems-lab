import { setupServer } from 'msw/node';
import { createHandlers } from './handlers';
import type { Scenario } from './scenarios';

/**
 * node 测试用 MSW server 工厂：按场景启动真实 HTTP 拦截，
 * 让单测经 fetch 复用与 dev 相同的 Mock（AC-2：Mock 经 HTTP 层可被测试复用）。
 */
export function createMockServer(scenario: Scenario) {
  return setupServer(...createHandlers(scenario));
}
