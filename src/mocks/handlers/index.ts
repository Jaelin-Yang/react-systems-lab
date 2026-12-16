import { createDashboardHandler } from './dashboard';
import { createHealthHandler } from './health';
import { createProductsHandler } from './products';
import { createUsersHandler } from './users';
import { currentScenario, type Scenario } from '../scenarios';

/** 按场景组装全部 handlers（浏览器 worker 与 node 测试 server 共用同一组装逻辑）。 */
export function createHandlers(scenario: Scenario) {
  return [
    createHealthHandler(scenario),
    ...createDashboardHandler(),
    ...createProductsHandler(),
    ...createUsersHandler(),
  ];
}

/** 默认 handlers（dev 按 VITE_MSW_SCENARIO 选择场景）。 */
export const handlers = createHandlers(currentScenario());
