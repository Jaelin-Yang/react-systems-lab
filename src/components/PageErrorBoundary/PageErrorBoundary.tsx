import { Component } from 'react';
import type { ReactNode } from 'react';
import ErrorState from '../ErrorState/ErrorState';

interface PageErrorBoundaryProps {
  children: ReactNode;
  /** 自定义兜底渲染；缺省用 ErrorState + 统一重试。 */
  fallback?: (error: Error, reset: () => void) => ReactNode;
}

interface PageErrorBoundaryState {
  error: Error | null;
}

/**
 * 路由级错误边界（T15）：子树渲染抛错时隔离当前路由，
 * 展示 ErrorState（含重试）而非整站白屏；重试通过重置状态重新渲染子树。
 */
class PageErrorBoundary extends Component<PageErrorBoundaryProps, PageErrorBoundaryState> {
  state: PageErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): PageErrorBoundaryState {
    return { error };
  }

  // 错误上报（componentDidCatch）留待接入上报通道，当前 AC 范围仅需兜底 + 重试
  private handleReset = (): void => {
    this.setState({ error: null });
  };

  render(): ReactNode {
    const { error } = this.state;
    const { children, fallback } = this.props;

    if (error === null) return children;
    if (fallback) return fallback(error, this.handleReset);

    return (
      <ErrorState
        title="页面渲染失败"
        description="页面在渲染时出现异常，当前路由已被隔离，可尝试重试恢复。"
        detail={error.message}
        onRetry={this.handleReset}
      />
    );
  }
}

export default PageErrorBoundary;
