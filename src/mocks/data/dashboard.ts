/**
 * Dashboard Mock 种子数据（T17）：确定性规则生成、无随机源。
 * 仅经 MSW HTTP 端点暴露，禁止页面/业务代码直接 import 本文件（CLAUDE.md 规则 12）。
 */
import type { ActivityItem, DashboardStat, TrendPoint, TrendRange } from '../../api/dashboard';

/** 统计卡种子（数值与 BETE-23 线框 UI-04 演示值一致，接线不改视觉基准）。 */
export const dashboardStatsSeed: readonly DashboardStat[] = [
  {
    key: 'users',
    label: '用户数',
    value: '12,538',
    trend: { direction: 'up', percent: '12.5%', tone: 'success' },
  },
  {
    key: 'products',
    label: '商品数',
    value: '8,320',
    trend: { direction: 'up', percent: '3.1%', tone: 'success' },
  },
  {
    key: 'requests',
    label: '请求次数',
    value: '1.2M',
    // §5.2：请求次数上升为绿 → 下降按镜像语义为红
    trend: { direction: 'down', percent: '2.4%', tone: 'error' },
  },
  {
    key: 'errors',
    label: '错误次数',
    value: '346',
    // §5.2：错误次数上升为红
    trend: { direction: 'up', percent: '0.8%', tone: 'error' },
  },
];

/** 最近活动种子（前 3 条默认展示，其余随「全部」展开）。 */
export const dashboardActivitiesSeed: readonly ActivityItem[] = [
  { id: 'act-1', actor: '张三', action: '登录成功', time: '2 分钟前', tone: 'success' },
  { id: 'act-2', actor: '李四', action: '创建商品', time: '15 分钟前', tone: 'info' },
  { id: 'act-3', actor: '系统', action: '定时任务', time: '1 小时前', tone: 'default' },
  { id: 'act-4', actor: '王五', action: '更新资料', time: '3 小时前', tone: 'info' },
  { id: 'act-5', actor: '系统', action: '备份完成', time: '6 小时前', tone: 'default' },
];

/** 日期格式：YYYY-MM-DD。 */
function formatDate(date: Date): string {
  const pad = (n: number): string => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/**
 * 按 range 生成确定性趋势序列（无随机源，同 range 结果逐字节一致）：
 *  - visits 基线 8,000 + 周内正弦起伏 + 日索引线性漂移；
 *  - uv 约为 visits 的 55%–70%（按日索引取相位）。
 */
export function buildTrendSeed(range: TrendRange): TrendPoint[] {
  const days = range === '7d' ? 7 : 30;
  const points: TrendPoint[] = [];
  // 固定锚点日期：保证确定性（不依赖「今天」），序列从锚点向前回溯。
  const anchor = Date.UTC(2026, 11, 15);
  for (let i = days - 1; i >= 0; i -= 1) {
    const date = new Date(anchor - i * 86_400_000);
    const index = days - 1 - i;
    const wave = Math.round(Math.sin((index / 7) * Math.PI * 2) * 1200);
    const drift = index * 37;
    const visits = 8000 + wave + drift;
    const uv = Math.round(visits * (0.55 + (index % 5) * 0.03));
    points.push({ date: formatDate(date), visits, uv });
  }
  return points;
}
