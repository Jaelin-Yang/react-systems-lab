import { Button, Collapse, InputNumber, Skeleton, Tabs, Tag } from 'antd';
import CodeBlock from '@/components/CodeBlock/CodeBlock';
import PageHeader from '@/components/PageHeader/PageHeader';
import ResultPanel from '@/components/ResultPanel/ResultPanel';
import { QUERY_MOBILE, useMediaQuery } from '@/hooks/useMediaQuery';
import { EXPERIMENTS, statusMeta } from './experiments';
import type { ExperimentKey, ExperimentRunState, RunStatus } from './experiments';
import ExperimentImage from './ExperimentImage';
import styles from './PlaygroundView.module.less';

interface PlaygroundViewProps {
  /** 当前实验键（Tabs 受控）。 */
  activeKey: ExperimentKey;
  /** 切换实验（容器只改 activeKey 与播报，不动各实验状态）。 */
  onTabChange: (key: ExperimentKey) => void;
  /** 当前实验的运行状态（按实验键隔离）。 */
  run: ExperimentRunState;
  /** 参数变更（运行中由容器禁用）。 */
  onParamChange: (paramKey: string, value: number) => void;
  onRun: () => void;
  onStop: () => void;
  onReset: () => void;
  onClearLogs: () => void;
  /** 运行 / 切换 / 重置播报（role="status"，spec §6）。 */
  announcement: string;
}

/** 空结果占位文案（按状态）。 */
const EMPTY_TEXT: Record<RunStatus, string> = {
  idle: '点击运行开始实验：配置左侧参数后点击「运行」，结果与日志会实时出现在这里。',
  running: '运行中，等待首个事件…',
  done: '运行完成，明细见日志面板。',
  partial: '运行完成（部分失败），失败明细见日志面板。',
  failed: '实验失败，原因见日志面板的 ERROR 事件。',
  stopped: '实验已停止，点击「运行」可重新开始。',
};

/**
 * Engineering Playground 视图（UI-07 / wireframe §4）：
 * 七类实验共享同一工作区模板（实验说明 / 参数控制 / 运行·停止·重置 /
 * 结果面板 / 日志 / 结论与原理），只替换参数、结果可视化与日志语义。
 */
function PlaygroundView({
  activeKey,
  onTabChange,
  run,
  onParamChange,
  onRun,
  onStop,
  onReset,
  onClearLogs,
  announcement,
}: PlaygroundViewProps) {
  const isMobile = useMediaQuery(QUERY_MOBILE);
  const def = EXPERIMENTS.find((item) => item.key === activeKey) ?? EXPERIMENTS[0];
  const status = statusMeta(run.status);
  const isRunning = run.status === 'running';

  const failNote =
    run.status === 'failed' ? (
      <p className={styles.failNote}>
        {def.failNote ?? '实验失败：请查看日志中的 ERROR 事件，调整参数后重新运行。'}
      </p>
    ) : null;

  // 图片栅格按 runParams（运行开始时的参数快照）渲染：运行后改参数不改变已产生的结果。
  const imageGrid =
    activeKey === 'image' && run.status !== 'idle' ? (
      <div className={styles.imageGrid}>
        {Array.from({ length: run.runParams.normalCount }, (_, index) => (
          <ExperimentImage key={`n${index}`} kind="normal" label={`正常图片 #${index + 1}`} />
        ))}
        <ExperimentImage
          key="slow"
          kind="slow"
          label="慢加载图片"
          delayMs={run.runParams.slowDelay}
        />
        {Array.from({ length: run.runParams.brokenCount }, (_, index) => (
          <ExperimentImage key={`b${index}`} kind="broken" label={`失效图片 #${index + 1}`} />
        ))}
      </div>
    ) : null;

  const timelineList =
    run.timeline.length > 0 ? (
      <ol className={styles.timeline}>
        {run.timeline.map((entry) => (
          <li key={entry.id} className={styles.timelineItem}>
            <span className={styles.timelineDot} data-tone={entry.tone} aria-hidden="true" />
            <span>{entry.text}</span>
          </li>
        ))}
      </ol>
    ) : null;

  // 运行中且尚无指标/时间线 → 指标占位骨架（wireframe §4 状态行）。
  const runSkeleton =
    isRunning && !run.metrics && !timelineList ? (
      <Skeleton active title={false} paragraph={{ rows: 2 }} />
    ) : null;

  const resultChildren =
    failNote || imageGrid || timelineList || runSkeleton ? (
      <>
        {failNote}
        {imageGrid}
        {timelineList}
        {runSkeleton}
      </>
    ) : null;

  return (
    <>
      <PageHeader
        title="Engineering Playground"
        description="验证缓存、重试、渲染等工程模式的行为"
        actions={<Tag color="processing">本地模拟 · 无网络请求</Tag>}
      />

      <p className={styles.srOnly} role="status">
        {announcement}
      </p>

      <Tabs
        className={styles.tabs}
        activeKey={activeKey}
        onChange={(key) => {
          const next = EXPERIMENTS.find((item) => item.key === key);
          if (next) onTabChange(next.key);
        }}
        items={EXPERIMENTS.map((item) => ({ key: item.key, label: item.label }))}
      />

      {/* 工作区：内容宽 ≥900px 双栏（控制 300px + 结果自适应），窄屏纵向堆叠（控制在前）。 */}
      <div className={styles.workspace}>
        <div className={styles.controlPanel}>
          <Collapse
            className={styles.intro}
            defaultActiveKey={['intro']}
            items={[
              {
                key: 'intro',
                label: '实验说明',
                children: (
                  <>
                    <p className={styles.paragraph}>
                      <strong>目标：</strong>
                      {def.goal}
                    </p>
                    <p className={styles.paragraph}>
                      <strong>前置条件：</strong>
                      {def.prereq}
                    </p>
                  </>
                ),
              },
            ]}
          />

          <div className={styles.paramCard}>
            <p className={styles.paramTitle}>参数控制</p>
            {def.params.map((param) => {
              const inputId = `param-${def.key}-${param.key}`;
              return (
                <div className={styles.paramField} key={param.key}>
                  <label className={styles.paramLabel} htmlFor={inputId}>
                    {param.label}
                  </label>
                  <InputNumber
                    id={inputId}
                    className={styles.paramInput}
                    min={param.min}
                    max={param.max}
                    step={param.step ?? 1}
                    value={run.params[param.key]}
                    suffix={param.unit}
                    disabled={isRunning}
                    onChange={(value) => {
                      if (value !== null) onParamChange(param.key, value);
                    }}
                  />
                  <p className={styles.paramHint}>{param.hint}</p>
                </div>
              );
            })}
          </div>

          <div className={styles.actions}>
            <Button
              type="primary"
              block={isMobile}
              loading={isRunning}
              disabled={isRunning}
              onClick={onRun}
            >
              运行
            </Button>
            <Button block={isMobile} disabled={!isRunning} onClick={onStop}>
              停止
            </Button>
            <Button block={isMobile} onClick={onReset}>
              重置
            </Button>
          </div>
        </div>

        <div className={styles.resultArea}>
          <ResultPanel
            title="实验结果"
            status={status}
            metrics={run.metrics ?? undefined}
            emptyText={resultChildren ? undefined : EMPTY_TEXT[run.status]}
          >
            {resultChildren}
          </ResultPanel>
        </div>
      </div>

      <div className={styles.logCard}>
        <CodeBlock
          title="运行日志（时间升序）"
          lines={run.logs}
          height={280}
          emptyText="暂无日志：点击「运行」后这里会记录每个事件。"
          actions={
            <button
              type="button"
              className={styles.clearBtn}
              onClick={onClearLogs}
              disabled={run.logs.length === 0}
            >
              清空
            </button>
          }
        />
      </div>

      <Collapse
        className={styles.conclusion}
        defaultActiveKey={['conclusion']}
        items={[
          {
            key: 'conclusion',
            label: '结论与注意事项',
            children: <p className={styles.paragraph}>{def.conclusion}</p>,
          },
          {
            key: 'principle',
            label: '原理说明（代码示例）',
            children: <CodeBlock content={def.principle} height={240} />,
          },
        ]}
      />
    </>
  );
}

export default PlaygroundView;
