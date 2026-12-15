/**
 * /api/health 的 Mock 固定数据（T06）。
 * 仅经 MSW HTTP 暴露，禁止页面/业务代码直接 import 本文件（CLAUDE.md 规则 12）。
 */
export interface HealthPayload {
  status: 'up';
  service: string;
  version: string;
  mock: true;
}

export const healthData: HealthPayload = {
  status: 'up',
  service: 'react-systems-lab',
  version: '0.0.1',
  mock: true,
};
