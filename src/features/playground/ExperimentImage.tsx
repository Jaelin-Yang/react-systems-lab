import { useEffect, useState } from 'react';
import styles from './ExperimentImage.module.less';

/** 内联 SVG 占位图（无网络依赖；# 已 URL 编码为 %23）。 */
const NORMAL_SRC =
  'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="96" height="64"><rect width="96" height="64" fill="%232563eb"/><circle cx="48" cy="28" r="12" fill="%23bfdbfe"/><rect x="12" y="46" width="72" height="8" rx="4" fill="%231d4ed8"/></svg>';

/** 必定解码失败的地址（演示 onError 兜底，无网络依赖）。 */
const BROKEN_SRC = 'data:image/png;base64,not-valid-base64!!';

export type ExperimentImageKind = 'normal' | 'slow' | 'broken';

interface ExperimentImageProps {
  /** 图片类型：正常 / 慢加载 / 失效。 */
  kind: ExperimentImageKind;
  /** 卡片说明（figcaption）。 */
  label: string;
  /** 慢加载占位时长（仅 kind=slow）。 */
  delayMs?: number;
}

/**
 * 图片加载实验的单张演示图（PROJECT_PLAN §12.5 图片加载）：
 * 正常图直接可见；慢图先展示占位再显示；失效图触发 onError 兜底。
 */
function ExperimentImage({ kind, label, delayMs = 0 }: ExperimentImageProps) {
  const [phase, setPhase] = useState<'wait' | 'show' | 'error'>(kind === 'slow' ? 'wait' : 'show');

  useEffect(() => {
    if (kind !== 'slow') return;
    const timer = window.setTimeout(() => setPhase('show'), delayMs);
    return () => window.clearTimeout(timer);
  }, [kind, delayMs]);

  const handleError = () => setPhase('error');

  return (
    <figure className={styles.card}>
      <div className={styles.frame}>
        {phase === 'wait' && (
          <p className={styles.placeholder}>慢加载占位 · {delayMs}ms 后开始加载</p>
        )}
        {phase === 'show' && (
          <img
            className={styles.image}
            src={kind === 'broken' ? BROKEN_SRC : NORMAL_SRC}
            alt={label}
            onError={handleError}
          />
        )}
        {phase === 'error' && <p className={styles.fallback}>加载失败 · 已切换兜底占位</p>}
      </div>
      <figcaption className={styles.caption}>{label}</figcaption>
    </figure>
  );
}

export default ExperimentImage;
