import type { TrendTone } from '@/components/TrendBadge/TrendBadge';

/**
 * UI-04 页面级演示数据（placeholder）——明确标记：以下全部为演示数据，
 * 非接口返回；本文件位于页面目录内、非 MSW Mock 文件（src/mocks/ 尚未引入），
 * 页面只允许 import 本文件，禁止 import 任何 mock 文件（AC-6）。
 * T06–T20 请求层接入后，由 service 层替换本文件的全部导出。
 */

/** 趋势时间范围（Segmented 选项，spec §5.2）。 */
export type TrendRange = '7d' | '30d';

/** 趋势图区块状态：就绪 / 空数据 / 接口错误（spec §5.3 Empty/Error）。 */
export type TrendState = 'ready' | 'empty' | 'error';

/** 活动事件状态点语义色（文字始终在，颜色仅作辅助）。 */
export type ActivityTone = 'success' | 'info' | 'default';

/** 统计卡指标 key（与图标/语义色映射一一对应）。 */
export type StatKey = 'users' | 'products' | 'requests' | 'errors';

export interface DemoStat {
  key: StatKey;
  label: string;
  value: string;
  trend: {
    direction: 'up' | 'down';
    percent: string;
    tone: TrendTone;
  };
}

export interface ActivityItem {
  id: string;
  actor: string;
  action: string;
  /** 相对时间文案（如「2 分钟前」）。 */
  time: string;
  tone: ActivityTone;
}

/**
 * 演示状态开关（页面级标记）：当前两字段均硬编码为 'ready'（默认只走就绪态）；
 * 需要查看空态/错误态分支时，手动把对应字段改成 'empty' / 'error' 后刷新页面
 * ——它不会随请求变化，只是给视觉回归用的静态开关。接入真实接口后删除，
 * 改由请求结果驱动。
 */
export interface DemoStates {
  trend: TrendState;
  activity: 'ready' | 'empty';
}

export const DEMO_STATES: DemoStates = {
  trend: 'ready',
  activity: 'ready',
};

/** 演示统计指标（线框 UI-04 结构示意值）。 */
export const DEMO_STATS: readonly DemoStat[] = [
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
    // spec §5.2：请求次数上升为绿 → 下降按镜像语义为红（见 issue 进度评论说明）
    trend: { direction: 'down', percent: '2.4%', tone: 'error' },
  },
  {
    key: 'errors',
    label: '错误次数',
    value: '346',
    // spec §5.2：错误次数上升为红
    trend: { direction: 'up', percent: '0.8%', tone: 'error' },
  },
];

/** 演示最近活动（线框 UI-04；前 3 条默认展示，其余随「全部」展开）。 */
export const DEMO_ACTIVITIES: readonly ActivityItem[] = [
  { id: 'act-1', actor: '张三', action: '登录成功', time: '2 分钟前', tone: 'success' },
  { id: 'act-2', actor: '李四', action: '创建商品', time: '15 分钟前', tone: 'info' },
  { id: 'act-3', actor: '系统', action: '定时任务', time: '1 小时前', tone: 'default' },
  { id: 'act-4', actor: '王五', action: '更新资料', time: '3 小时前', tone: 'info' },
  { id: 'act-5', actor: '系统', action: '备份完成', time: '6 小时前', tone: 'default' },
];
