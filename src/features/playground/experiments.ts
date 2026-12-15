import type { ResultMetric } from '@/components/ResultPanel/ResultPanel';
import type { StatusTone } from '@/components/StatusTag/StatusTag';

/**
 * 实验键（PROJECT_PLAN §12.5 七类 + BETE-26 T11 新增失败分类，共八类）：
 * 并发/去重/缓存/重试/失败分类/渲染/边界/图片。
 */
export type ExperimentKey =
  | 'concurrency'
  | 'dedup'
  | 'cache'
  | 'retry'
  | 'failureClass'
  | 'render'
  | 'errorBoundary'
  | 'image';

/** 运行状态（AC-4：运行中/已完成/部分失败/失败/重置/停止 分支齐全）。 */
export type RunStatus = 'idle' | 'running' | 'done' | 'partial' | 'failed' | 'stopped';

/** 日志事件级别（线框日志面板：INFO/OK/WARN/ERROR/RETRY 文字前缀）。 */
export type LogLevel = 'INFO' | 'OK' | 'WARN' | 'ERROR' | 'RETRY';

/** 单条日志行。 */
export interface LogLine {
  /** 时间戳 HH:mm:ss.SSS。 */
  time: string;
  /** 事件级别。 */
  level: LogLevel;
  /** 事件正文。 */
  message: string;
}

/** 结果时间线条目（状态词 + 语义色点，文字必现不依赖颜色）。 */
export interface TimelineEntry {
  /** 稳定键。 */
  id: string;
  /** 事件描述（含「成功/失败/合并」等状态词）。 */
  text: string;
  /** 点颜色（StatusTag 同源 tone）。 */
  tone: StatusTone;
}

/** 参数控件定义。 */
export interface ExperimentParam {
  /** 参数键（写入 run.params）。 */
  key: string;
  /** 控件标签。 */
  label: string;
  /** 默认值。 */
  default: number;
  /** 最小值。 */
  min: number;
  /** 最大值。 */
  max: number;
  /** 步进（默认 1）。 */
  step?: number;
  /** 单位（输入框 suffix，如 ms / %；antd 6 已废弃 addonAfter）。 */
  unit?: string;
  /** 控件下方解释（12px 次级文本）。 */
  hint: string;
}

/** 单个实验的静态定义（模板数据，不复制八份布局）。 */
export interface ExperimentDefinition {
  /** 实验键。 */
  key: ExperimentKey;
  /** Tabs 标签。 */
  label: string;
  /** 实验目标（实验说明 Collapse）。 */
  goal: string;
  /** 前置条件。 */
  prereq: string;
  /** 参数控件列表。 */
  params: readonly ExperimentParam[];
  /** 结论与注意事项（页底常驻 Collapse）。 */
  conclusion: string;
  /** 原理说明代码示例（CodeBlock content 模式）。 */
  principle: string;
  /** 失败态提示（缺省用通用文案）。 */
  failNote?: string;
}

/** 单个实验的运行状态（按实验键隔离存储，切换不互相污染）。 */
export interface ExperimentRunState {
  /** 运行状态。 */
  status: RunStatus;
  /** 当前参数值（运行外可编辑）。 */
  params: Record<string, number>;
  /** 运行开始时的参数快照：结果区按快照渲染，运行后改参数不影响已产生的结果。 */
  runParams: Record<string, number>;
  /** 指标行（运行中随进度刷新；idle 为 null）。 */
  metrics: ResultMetric[] | null;
  /** 结果时间线。 */
  timeline: TimelineEntry[];
  /** 日志（时间升序）。 */
  logs: LogLine[];
}

export const EXPERIMENTS: readonly ExperimentDefinition[] = [
  {
    key: 'concurrency',
    label: '并发控制',
    goal: '观察并发池如何限制同时进行的请求：对比总耗时、成功率与并发数的关系。',
    prereq: '无需网络。请求延迟与失败由浏览器本地定时器模拟，指标为真实计时的模拟结果。',
    params: [
      {
        key: 'concurrency',
        label: '并发数',
        default: 3,
        min: 1,
        max: 8,
        hint: '同时在途的请求上限',
      },
      {
        key: 'requests',
        label: '请求次数',
        default: 12,
        min: 4,
        max: 40,
        hint: '本次实验发起的请求总数',
      },
      {
        key: 'delay',
        label: '模拟延迟',
        default: 120,
        min: 50,
        max: 500,
        unit: 'ms',
        hint: '每个请求的模拟响应耗时',
      },
      {
        key: 'failRate',
        label: '失败率',
        default: 20,
        min: 0,
        max: 50,
        unit: '%',
        hint: '单个请求模拟失败的概率',
      },
    ],
    conclusion:
      '并发上限把总耗时压到约 ⌈请求次数/并发数⌉ × 单次延迟，但不降低单请求失败率——它保护下游容量，不改变网络本身。上限过小退化为串行，过大则瞬时压力集中。',
    principle: `// 并发池：最多 limit 个请求同时在途
async function pooled<T>(tasks: (() => Promise<T>)[], limit: number) {
  const results: T[] = [];
  let cursor = 0;
  const workers = Array.from({ length: limit }, async () => {
    while (cursor < tasks.length) {
      const index = cursor++;
      results[index] = await tasks[index]();
    }
  });
  await Promise.all(workers);
  return results;
}`,
  },
  {
    key: 'dedup',
    label: '请求去重',
    goal: '连续触发相同 key 的请求，观察在途请求如何被合并复用，以及去重的生效边界。',
    prereq: '无需网络。去重窗口为「请求在途期间」，响应完成后再次触发会重新发起。',
    params: [
      {
        key: 'triggers',
        label: '触发次数',
        default: 8,
        min: 2,
        max: 20,
        hint: '同一事件循环内对同 key 的连续触发',
      },
      {
        key: 'delay',
        label: '模拟延迟',
        default: 150,
        min: 50,
        max: 500,
        unit: 'ms',
        hint: '被合并的那个请求的响应耗时',
      },
      {
        key: 'failRate',
        label: '失败率',
        default: 0,
        min: 0,
        max: 30,
        unit: '%',
        hint: '请求模拟失败的概率',
      },
    ],
    conclusion:
      '去重只合并「同 key 且在途」的请求；请求完成后缓存结果是另一个机制（见缓存策略）。把 Query 缓存命中误称为请求去重是常见混淆——两者边界不同。',
    principle: `// 请求去重：同 key 在途请求复用同一个 Promise
const inflight = new Map<string, Promise<unknown>>();

function deduped<T>(key: string, fetcher: () => Promise<T>): Promise<T> {
  const hit = inflight.get(key);
  if (hit) return hit as Promise<T>;
  const request = fetcher().finally(() => inflight.delete(key));
  inflight.set(key, request);
  return request;
}`,
  },
  {
    key: 'cache',
    label: '缓存策略',
    goal: '演示首次请求、缓存命中与过期重新请求的完整生命周期，观察 staleTime 对命中率的影响。',
    prereq: '无需网络。缓存与过期判断在页面内存中模拟，每次访问间隔 30ms。',
    params: [
      {
        key: 'accesses',
        label: '访问次数',
        default: 6,
        min: 2,
        max: 20,
        hint: '连续读取同一 key 的次数',
      },
      {
        key: 'staleTime',
        label: '缓存有效期',
        default: 600,
        min: 100,
        max: 2000,
        unit: 'ms',
        hint: 'staleTime：期内命中，过期重取',
      },
      {
        key: 'delay',
        label: '模拟延迟',
        default: 100,
        min: 50,
        max: 300,
        unit: 'ms',
        hint: '未命中时的请求耗时',
      },
    ],
    conclusion:
      'staleTime 内的访问直接命中（快但可能旧），过期后重新请求（新但更慢）。命中率取决于访问间隔与有效期的比例；gcTime 决定无人使用后缓存保留多久。',
    principle: `// 缓存生命周期：首次请求 → 期内命中 → 过期重取
if (cache.has(key) && Date.now() - cache.get(key).at < staleTime) {
  return cache.get(key).data; // 命中：不发请求
}
const data = await fetcher(); // 未命中 / 已过期
cache.set(key, { data, at: Date.now() });`,
  },
  {
    key: 'retry',
    label: '重试退避',
    goal: '模拟间歇性失败的请求，观察指数退避如何安排重试，以及重试耗尽后的最终失败状态。',
    prereq: '无需网络。每次尝试独立判定失败，退避等待用本地定时器模拟。',
    params: [
      {
        key: 'requests',
        label: '请求次数',
        default: 6,
        min: 2,
        max: 12,
        hint: '本次实验的请求总数',
      },
      {
        key: 'maxRetry',
        label: '最大重试',
        default: 3,
        min: 0,
        max: 5,
        hint: '单个请求失败后的最大重试次数',
      },
      {
        key: 'backoff',
        label: '退避基数',
        default: 100,
        min: 50,
        max: 500,
        unit: 'ms',
        hint: '第 n 次重试等待 基数 × 2ⁿ⁻¹',
      },
      {
        key: 'failRate',
        label: '失败率',
        default: 50,
        min: 0,
        max: 80,
        unit: '%',
        hint: '单次尝试模拟失败的概率',
      },
    ],
    conclusion:
      '指数退避（基数 × 2ⁿ）把重试压力逐次推后，避免故障时雪崩式重试；对参数错误类失败重试没有意义。重试次数为 0 时首次失败即结束。',
    principle: `// 指数退避重试
async function withRetry(fn: () => Promise<void>, maxRetry: number, backoff: number) {
  for (let attempt = 0; ; attempt++) {
    try {
      return await fn();
    } catch (error) {
      if (attempt >= maxRetry) throw error;
      const wait = backoff * 2 ** attempt; // 100 → 200 → 400 …
      await new Promise((r) => setTimeout(r, wait));
    }
  }
}`,
  },
  {
    key: 'failureClass',
    label: '失败分类',
    goal: '观察 8 个固定失败场景如何被归类为 ApiError 六类（http/business/cancel/token/network/timeout），以及重试策略对每一类的放行或拒绝。',
    prereq:
      '无需网络。分类复用真实 ApiError，重试判定复用 QueryClient 的 shouldRetryQuery（同一函数）；尝试耗时为本地定时器模拟。',
    params: [
      {
        key: 'maxRetry',
        label: '最大重试',
        default: 2,
        min: 0,
        max: 3,
        hint: '实验重试上限（0 = 关闭重试，观察上限截断策略放行）',
      },
      {
        key: 'backoff',
        label: '退避基数',
        default: 100,
        min: 50,
        max: 500,
        unit: 'ms',
        hint: '可重试场景的退避等待（教学参数，真实策略见原理）',
      },
      {
        key: 'delay',
        label: '尝试延迟',
        default: 60,
        min: 20,
        max: 200,
        unit: 'ms',
        hint: '每次尝试的模拟响应耗时',
      },
    ],
    conclusion:
      '归类发生在拦截器出口（toApiError）：401、其余 4xx、business、cancel、token 是确定性失败，重试只会放大问题；5xx、network、timeout 是瞬时故障，走指数退避。本实验的退避基数是教学参数——真实 QueryClient 用 retryDelayQuery（1s→2s→4s，封顶 8s）。',
    principle: `// 失败分类 → 重试判定（复用真实 ApiError + shouldRetryQuery）
const error = toApiError(err); // http / business / cancel / token / network / timeout
if (shouldRetryQuery(failureCount, error)) {
  await sleep(retryDelayQuery(failureCount)); // 1s → 2s → 4s，封顶 8s
} // 401/4xx/business/cancel/token → 不重试；5xx/network/timeout → 重试`,
  },
  {
    key: 'render',
    label: '重复渲染',
    goal: '统计「每次更新渲染全部组件」与「仅变化组件重渲染」的渲染次数与耗时差异。',
    prereq: '无需网络。以纯函数调用计数模拟组件渲染，耗时为 performance.now() 真实测量。',
    params: [
      {
        key: 'updates',
        label: '更新次数',
        default: 200,
        min: 10,
        max: 500,
        hint: '模拟触发的状态更新轮数',
      },
      {
        key: 'components',
        label: '组件个数',
        default: 8,
        min: 1,
        max: 20,
        hint: '每轮参与渲染的组件数量',
      },
    ],
    conclusion:
      '渲染次数减少不等于用户体验提升：先用 Profiler 找到真实瓶颈再优化。依赖不稳定的 memo/useMemo 只会增加开销与阅读成本；本实验的「优化后」假设每次仅一个组件变化。',
    principle: `// memo：依赖不变则跳过重渲染
const MemoizedList = memo(function List({ items }: { items: Item[] }) {
  return <ul>{items.map((item) => <li key={item.id}>{item.label}</li>)}</ul>;
});
// useMemo / useCallback 同理：缓存的是「结果」，不是「正确性」`,
  },
  {
    key: 'errorBoundary',
    label: '错误边界',
    goal: '故意触发子组件渲染异常，观察 Error Boundary 的局部 fallback 与恢复路径。',
    prereq: '无需网络。异常在定时器回调中被抛出并由边界捕获，不影响页面其余部分。',
    params: [
      {
        key: 'triggerDelay',
        label: '触发延迟',
        default: 400,
        min: 100,
        max: 2000,
        unit: 'ms',
        hint: '运行后多久抛出子组件异常',
      },
    ],
    conclusion:
      'Error Boundary 只能捕获子组件渲染期异常；事件处理器、异步回调与边界自身错误都捕获不到。fallback 必须提供恢复入口，否则局部故障会演变成整页不可用。',
    principle: `class ErrorBoundary extends React.Component<Props, State> {
  state = { hasError: false };
  static getDerivedStateFromError() {
    return { hasError: true }; // 渲染期异常 → 局部 fallback
  }
  componentDidCatch(error: Error) {
    report(error); // 上报，不吞掉
  }
  render() {
    return this.state.hasError ? <Fallback onRetry={this.reset} /> : this.props.children;
  }
}
// 注意：捕获不到 事件处理器 / setTimeout 异步回调里的异常`,
    failNote:
      '子组件异常已被 Error Boundary 捕获并展示局部 fallback；点击「重置」恢复后可再次运行。',
  },
  {
    key: 'image',
    label: '图片加载',
    goal: '对比正常图片、慢加载图片与失效图片的占位、加载与错误兜底行为。',
    prereq:
      '无需网络：正常图为内联 SVG data URI；失效图指向必定解码失败的地址，由 onError 展示兜底。',
    params: [
      {
        key: 'normalCount',
        label: '正常图片',
        default: 2,
        min: 1,
        max: 4,
        hint: '立即可见的正常图片数量',
      },
      {
        key: 'slowDelay',
        label: '慢图延迟',
        default: 1200,
        min: 200,
        max: 3000,
        unit: 'ms',
        hint: '慢加载图片的占位等待时长',
      },
      {
        key: 'brokenCount',
        label: '失效图片',
        default: 1,
        min: 0,
        max: 3,
        hint: '触发 onError 兜底的图片数量',
      },
    ],
    conclusion:
      '占位避免布局抖动，onError 兜底避免破图残影；loading="lazy" 只延后加载时机，不等于离线可用。慢加载占位应给出预期等待，避免用户以为页面卡死。',
    principle: `// 图片三态：占位 → 加载完成 / 失败兜底
<img
  src={src}
  alt={alt}
  loading="lazy"
  onLoad={() => setState('done')}
  onError={() => setState('error')} // 破图 → 兜底占位，不留残影
/>`,
  },
];

/** 默认参数快照。 */
export function defaultParams(def: ExperimentDefinition): Record<string, number> {
  const params: Record<string, number> = {};
  for (const param of def.params) {
    params[param.key] = param.default;
  }
  return params;
}

/** 每个实验一份独立初始状态（状态隔离的基础）。 */
export function createInitialRuns(): Record<ExperimentKey, ExperimentRunState> {
  const runs = {} as Record<ExperimentKey, ExperimentRunState>;
  for (const def of EXPERIMENTS) {
    const defaults = defaultParams(def);
    runs[def.key] = {
      status: 'idle',
      params: defaults,
      runParams: { ...defaults },
      metrics: null,
      timeline: [],
      logs: [],
    };
  }
  return runs;
}

/** 状态 → 徽标（文字 + tone；状态词必现，不以颜色为唯一提示）。 */
export function statusMeta(status: RunStatus): { label: string; tone: StatusTone } {
  switch (status) {
    case 'idle':
      return { label: '未运行', tone: 'default' };
    case 'running':
      return { label: '运行中', tone: 'info' };
    case 'done':
      return { label: '已完成', tone: 'success' };
    case 'partial':
      return { label: '部分失败', tone: 'warning' };
    case 'failed':
      return { label: '失败', tone: 'error' };
    case 'stopped':
      return { label: '已停止', tone: 'default' };
  }
}

/** 当前时间 HH:mm:ss.SSS（日志时间戳）。 */
export function formatClock(date: Date): string {
  const pad = (value: number, width = 2) => String(value).padStart(width, '0');
  return `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}.${pad(date.getMilliseconds(), 3)}`;
}
