import { Component } from 'react';
import type { ReactNode } from 'react';
import ErrorState from '@/components/ErrorState/ErrorState';

interface StartupErrorBoundaryProps {
  children: ReactNode;
}

interface StartupErrorBoundaryState {
  error: Error | null;
}

/**
 * 启动期错误边界（T12 / AC-1）：Provider 组合或首屏路由渲染抛错时，
 * 呈现「应用启动失败」+ 原始错误详情 + 刷新重试，而不是白屏。
 * 页面级异常仍由 ShellLayout 内的 PageErrorBoundary 按路由隔离，两层职责不重叠。
 */
class StartupErrorBoundary extends Component<StartupErrorBoundaryProps, StartupErrorBoundaryState> {
  state: StartupErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): StartupErrorBoundaryState {
    return { error };
  }

  /** 启动期错误重试 = 整页刷新（Provider 树已损坏，局部重置无法恢复）。 */
  private handleReload = (): void => {
    window.location.reload();
  };

  render(): ReactNode {
    const { error } = this.state;
    if (error === null) return this.props.children;

    return (
      <ErrorState
        title="应用启动失败"
        description="应用初始化时发生异常，请刷新页面重试；若持续失败请展开错误详情排查。"
        detail={error.message}
        onRetry={this.handleReload}
      />
    );
  }
}

export default StartupErrorBoundary;
