import { useCallback, useState } from 'react';
import { message } from 'antd';
import ConfirmDialog from '@/components/ConfirmDialog/ConfirmDialog';
import { usePrefsStore } from '@/stores/prefsStore';
import SettingsView from './SettingsView';
import type { SettingsPrefs, TableDensity, ThemeMode } from './prefs';

/** 播报时间戳（HH:mm:ss）：让 aria-live 内容随每次变更而变化，读屏才会重播。 */
function announceStamp(): string {
  const pad = (n: number): string => String(n).padStart(2, '0');
  const now = new Date();
  return `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
}

/**
 * 系统设置页面容器（UI-08，wireframe §5）：
 * - 偏好即时生效并持久化 localStorage（T14 起经 prefsStore，键值语义见 store），
 *   无保存按钮（范围裁决：避免「已修改未保存」双态）；
 * - 每次变更 antd message「已应用」（2s）+ aria-live 播报；
 * - 「恢复默认」经 ConfirmDialog 二次确认后回出厂值。
 */
function SettingsPage() {
  const sidebarCollapsed = usePrefsStore((s) => s.sidebarCollapsed);
  const themeMode = usePrefsStore((s) => s.themeMode);
  const tableDensity = usePrefsStore((s) => s.tableDensity);
  const setSidebarCollapsed = usePrefsStore((s) => s.setSidebarCollapsed);
  const setThemeMode = usePrefsStore((s) => s.setThemeMode);
  const setTableDensity = usePrefsStore((s) => s.setTableDensity);
  const resetPrefs = usePrefsStore((s) => s.resetPrefs);
  const [announcement, setAnnouncement] = useState('');
  const [resetOpen, setResetOpen] = useState(false);

  /** store 的 sidebarCollapsed 可为 null（未设置）；设置页 Switch 视未设置为展开。 */
  const prefs: SettingsPrefs = {
    sidebarCollapsed: sidebarCollapsed ?? false,
    themeMode,
    tableDensity,
  };

  /** 变更已应用的统一反馈：message 2s + aria-live 播报（播报带时间戳保证内容变化）。 */
  const announceApplied = useCallback(() => {
    setAnnouncement(`已应用 ${announceStamp()}`);
    message.success({ content: '已应用', duration: 2 });
  }, []);

  const handleThemeChange = useCallback(
    (mode: ThemeMode) => {
      setThemeMode(mode);
      announceApplied();
    },
    [setThemeMode, announceApplied],
  );

  const handleSidebarCollapsedChange = useCallback(
    (collapsed: boolean) => {
      setSidebarCollapsed(collapsed);
      announceApplied();
    },
    [setSidebarCollapsed, announceApplied],
  );

  const handleDensityChange = useCallback(
    (density: TableDensity) => {
      setTableDensity(density);
      announceApplied();
    },
    [setTableDensity, announceApplied],
  );

  const handleReset = useCallback(() => {
    resetPrefs();
    setResetOpen(false);
    setAnnouncement(`已恢复默认 ${announceStamp()}`);
    message.success({ content: '已恢复默认', duration: 2 });
  }, [resetPrefs]);

  return (
    <>
      <SettingsView
        prefs={prefs}
        announcement={announcement}
        onThemeChange={handleThemeChange}
        onSidebarCollapsedChange={handleSidebarCollapsedChange}
        onDensityChange={handleDensityChange}
        onReset={() => setResetOpen(true)}
      />

      <ConfirmDialog
        open={resetOpen}
        title="恢复默认设置？"
        description="将外观与布局偏好恢复为出厂值：浅色主题、侧栏展开、默认密度。"
        confirmText="恢复默认"
        onConfirm={handleReset}
        onCancel={() => setResetOpen(false)}
      />
    </>
  );
}

export default SettingsPage;
