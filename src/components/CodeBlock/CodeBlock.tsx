import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import styles from './CodeBlock.module.less';

/** 日志行（时间升序；级别用文字前缀 + 语义色区分，spec §5.2）。 */
export interface CodeBlockLine {
  /** 时间戳文案，如 12:03:01.123。 */
  time: string;
  /** 事件级别前缀：INFO / OK / WARN / ERROR / RETRY。 */
  level: string;
  /** 事件正文。 */
  message: string;
}

interface CodeBlockProps {
  /** 面板标题（头部左侧）。 */
  title?: string;
  /** 头部附加操作（如「清空」）；复制按钮由组件内置。 */
  actions?: ReactNode;
  /** 纯文本内容（代码 / 说明），与 lines 互斥。 */
  content?: string;
  /** 日志行；渲染为 时间 + 级别前缀 + 正文。 */
  lines?: readonly CodeBlockLine[];
  /** 面板高度 px（spec §5.2：240–320，默认 260）。 */
  height?: number;
  /** 无内容时的占位文案。 */
  emptyText?: string;
}

/** 级别 → 语义色类（未知级别回退 INFO 中性色）。 */
const LEVEL_CLASS: Record<string, string | undefined> = {
  INFO: styles.levelInfo,
  OK: styles.levelOk,
  WARN: styles.levelWarn,
  ERROR: styles.levelError,
  RETRY: styles.levelRetry,
};

function formatLines(lines: readonly CodeBlockLine[]): string {
  return lines.map((line) => `${line.time}  ${line.level}  ${line.message}`).join('\n');
}

/**
 * 深色代码 / 日志面板（spec §5.2 CodeBlock）：--panel-bg 底、圆角 8、
 * 等宽 13px、行高 1.6；右上角复制按钮有真实复制行为与成功反馈；
 * 日志按时间升序滚动到底部，高度 240–320px 内纵向滚动。
 */
function CodeBlock({
  title,
  actions,
  content,
  lines,
  height = 260,
  emptyText = '暂无内容',
}: CodeBlockProps) {
  const [copied, setCopied] = useState(false);
  const copyTimerRef = useRef<number | null>(null);
  const bodyRef = useRef<HTMLDivElement>(null);

  const text = lines && lines.length > 0 ? formatLines(lines) : (content ?? '');
  const hasContent = text.trim().length > 0;

  // 新日志滚到底部（仅客户端 effect；SSR 不执行）。
  useEffect(() => {
    if (lines && lines.length > 0 && bodyRef.current) {
      bodyRef.current.scrollTop = bodyRef.current.scrollHeight;
    }
  }, [lines]);

  useEffect(
    () => () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    },
    [],
  );

  const handleCopy = () => {
    if (!hasContent || !navigator.clipboard) return;
    void navigator.clipboard
      .writeText(text)
      .then(() => {
        setCopied(true);
        if (copyTimerRef.current !== null) {
          window.clearTimeout(copyTimerRef.current);
        }
        copyTimerRef.current = window.setTimeout(() => setCopied(false), 2000);
      })
      .catch(() => {
        // 剪贴板不可用（非安全上下文等）时静默失败，面板内容不受影响。
      });
  };

  const levelClass = (level: string) => LEVEL_CLASS[level] ?? styles.levelInfo;

  return (
    <div className={styles.codeBlock} style={{ height }}>
      {(title || actions) && (
        <div className={styles.header}>
          {title && <span className={styles.title}>{title}</span>}
          <div className={styles.headerActions}>
            <button
              type="button"
              className={styles.copyBtn}
              onClick={handleCopy}
              disabled={!hasContent}
            >
              {copied ? '已复制' : '复制'}
            </button>
            {actions}
          </div>
        </div>
      )}
      <div className={styles.body} ref={bodyRef}>
        {!hasContent ? (
          <p className={styles.empty}>{emptyText}</p>
        ) : lines && lines.length > 0 ? (
          <div className={styles.lines}>
            {lines.map((line, index) => (
              <div className={styles.line} key={`${line.time}-${index}`}>
                <span className={styles.time}>{line.time}</span>
                <span className={`${styles.level} ${levelClass(line.level)}`}>{line.level}</span>
                <span className={styles.message}>{line.message}</span>
              </div>
            ))}
          </div>
        ) : (
          <pre className={styles.content}>{text}</pre>
        )}
      </div>
    </div>
  );
}

export default CodeBlock;
