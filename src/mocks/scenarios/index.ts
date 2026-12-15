/**
 * Mock 场景（T06）：成功 / 延迟 / 失败 三类基础响应，经环境变量切换。
 *  - VITE_MSW_SCENARIO = success | delay | failure（默认 success，非法值回落 success）
 *  - 浏览器 dev 下由 Vite 注入 import.meta.env；node 测试中 import.meta.env 为 undefined。
 */
export const SCENARIOS = ['success', 'delay', 'failure'] as const;

export type Scenario = (typeof SCENARIOS)[number];

export const DEFAULT_SCENARIO: Scenario = 'success';

/** 按原始字符串解析场景：命中白名单原样返回，否则回落默认场景。 */
export function resolveScenario(raw: string | undefined): Scenario {
  return SCENARIOS.includes(raw as Scenario) ? (raw as Scenario) : DEFAULT_SCENARIO;
}

/** 当前生效场景（读 VITE_MSW_SCENARIO；node 环境无 env → 默认 success）。 */
export function currentScenario(): Scenario {
  return resolveScenario(import.meta.env?.VITE_MSW_SCENARIO);
}
