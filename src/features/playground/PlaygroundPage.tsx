import { useCallback, useEffect, useRef, useState } from 'react';
import { EXPERIMENTS, createInitialRuns, formatClock } from './experiments';
import type { ExperimentKey, ExperimentRunState } from './experiments';
import { SIMULATORS } from './simulate';
import type { SimulateHooks } from './simulate';
import PlaygroundView from './PlaygroundView';

/**
 * Engineering Playground 页面容器（UI-07 / wireframe §4）：
 * - 状态按实验键隔离（Record<ExperimentKey, ExperimentRunState>），
 *   切换 Tab 不丢各自运行状态，后台实验照常写入自己的日志；
 * - 运行 / 停止 / 重置 / 清空日志；重置保留参数（线框：清空结果与日志）；
 * - 定时器与代际号（gen）共同防陈旧写入：停止 / 重置 / 重跑后旧模拟器不再写状态。
 */
function PlaygroundPage() {
  const [activeKey, setActiveKey] = useState<ExperimentKey>('concurrency');
  const [runs, setRuns] = useState<Record<ExperimentKey, ExperimentRunState>>(createInitialRuns);
  /** 播报按实验键隔离：后台实验的运行结束播报不串到当前 Tab（aria-live 按 key 各自更新）。 */
  const [announcements, setAnnouncements] = useState<Record<ExperimentKey, string>>(() => {
    const initial = {} as Record<ExperimentKey, string>;
    for (const def of EXPERIMENTS) initial[def.key] = '';
    return initial;
  });

  /** 每个实验的定时器句柄（停止 / 重置 / 卸载统一清理）。 */
  const timersRef = useRef<Partial<Record<ExperimentKey, number[]>>>({});
  /** 代际号：每次运行 / 停止 / 重置 +1，旧模拟器 hooks 自动失效。 */
  const genRef = useRef<Partial<Record<ExperimentKey, number>>>({});

  const clearTimers = useCallback((key: ExperimentKey) => {
    const list = timersRef.current[key];
    if (list) {
      for (const id of list) {
        window.clearTimeout(id);
      }
      timersRef.current[key] = [];
    }
  }, []);

  const announce = useCallback((key: ExperimentKey, text: string) => {
    setAnnouncements((prev) => ({ ...prev, [key]: text }));
  }, []);

  // 卸载只清理定时器（无 setState，符合 set-state-in-effect 规则）。
  useEffect(
    () => () => {
      for (const key of Object.keys(timersRef.current) as ExperimentKey[]) {
        clearTimers(key);
      }
    },
    [clearTimers],
  );

  const handleTabChange = useCallback(
    (key: ExperimentKey) => {
      setActiveKey(key);
      const def = EXPERIMENTS.find((item) => item.key === key);
      announce(key, `已切换到 ${def?.label ?? key} 实验`);
    },
    [announce],
  );

  const handleParamChange = useCallback(
    (paramKey: string, value: number) => {
      if (runs[activeKey].status === 'running') return;
      setRuns((prev) => ({
        ...prev,
        [activeKey]: {
          ...prev[activeKey],
          params: { ...prev[activeKey].params, [paramKey]: value },
        },
      }));
    },
    [activeKey, runs],
  );

  const handleRun = useCallback(() => {
    const key = activeKey;
    const def = EXPERIMENTS.find((item) => item.key === key);
    const current = runs[key];
    if (!def || current.status === 'running') return;

    clearTimers(key);
    genRef.current[key] = (genRef.current[key] ?? 0) + 1;
    const gen = genRef.current[key];
    const params = { ...current.params };
    const stale = () => genRef.current[key] !== gen;

    setRuns((prev) => ({
      ...prev,
      [key]: {
        ...prev[key],
        status: 'running',
        // 参数快照进 runParams：结果区按本次运行的参数渲染，运行后改参数不动已产生的结果。
        runParams: { ...params },
        metrics: null,
        timeline: [],
        logs: [
          {
            time: formatClock(new Date()),
            level: 'INFO',
            message: `运行「${def.label}」开始（本地模拟，无网络请求）`,
          },
        ],
      },
    }));
    announce(key, `${def.label} 开始运行`);

    const hooks: SimulateHooks = {
      log: (level, message) => {
        if (stale()) return;
        setRuns((prev) => ({
          ...prev,
          [key]: {
            ...prev[key],
            logs: [...prev[key].logs, { time: formatClock(new Date()), level, message }],
          },
        }));
      },
      setMetrics: (metrics) => {
        if (stale()) return;
        setRuns((prev) => ({ ...prev, [key]: { ...prev[key], metrics } }));
      },
      setTimeline: (timeline) => {
        if (stale()) return;
        setRuns((prev) => ({ ...prev, [key]: { ...prev[key], timeline } }));
      },
      finish: (outcome, summary) => {
        if (stale()) return;
        clearTimers(key);
        setRuns((prev) => ({ ...prev, [key]: { ...prev[key], status: outcome } }));
        announce(key, `${def.label} 运行结束：${summary}`);
      },
      schedule: (fn, ms) => {
        if (stale()) return;
        const id = window.setTimeout(fn, ms);
        const list = timersRef.current[key] ?? [];
        list.push(id);
        timersRef.current[key] = list;
      },
      cancelled: stale,
    };

    SIMULATORS[key](params, hooks);
  }, [activeKey, runs, clearTimers, announce]);

  const handleStop = useCallback(() => {
    const key = activeKey;
    const def = EXPERIMENTS.find((item) => item.key === key);
    if (runs[key].status !== 'running') return;

    clearTimers(key);
    genRef.current[key] = (genRef.current[key] ?? 0) + 1;
    setRuns((prev) => ({
      ...prev,
      [key]: {
        ...prev[key],
        status: 'stopped',
        logs: [
          ...prev[key].logs,
          {
            time: formatClock(new Date()),
            level: 'WARN',
            message: '实验已手动停止（保留已产生的结果与日志）',
          },
        ],
      },
    }));
    announce(key, `${def?.label ?? key} 已停止`);
  }, [activeKey, runs, clearTimers, announce]);

  const handleReset = useCallback(() => {
    const key = activeKey;
    const def = EXPERIMENTS.find((item) => item.key === key);

    clearTimers(key);
    genRef.current[key] = (genRef.current[key] ?? 0) + 1;
    setRuns((prev) => ({
      ...prev,
      [key]: { ...prev[key], status: 'idle', metrics: null, timeline: [], logs: [] },
    }));
    announce(key, `${def?.label ?? key} 已重置：结果与日志清空`);
  }, [activeKey, clearTimers, announce]);

  const handleClearLogs = useCallback(() => {
    setRuns((prev) => ({
      ...prev,
      [activeKey]: { ...prev[activeKey], logs: [] },
    }));
    announce(activeKey, '日志已清空');
  }, [activeKey, announce]);

  return (
    <PlaygroundView
      activeKey={activeKey}
      onTabChange={handleTabChange}
      run={runs[activeKey]}
      onParamChange={handleParamChange}
      onRun={handleRun}
      onStop={handleStop}
      onReset={handleReset}
      onClearLogs={handleClearLogs}
      announcement={announcements[activeKey] ?? ''}
    />
  );
}

export default PlaygroundPage;
