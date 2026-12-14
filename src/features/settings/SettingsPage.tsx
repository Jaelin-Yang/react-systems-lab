import { useCallback, useState } from 'react';
import { message } from 'antd';
import ConfirmDialog from '@/components/ConfirmDialog/ConfirmDialog';
import SettingsView from './SettingsView';
import {
  DEFAULT_PREFS,
  loadPrefs,
  resetPrefs,
  saveSidebarCollapsed,
  saveTableDensity,
  saveThemeMode,
} from './prefs';
import type { SettingsPrefs, TableDensity, ThemeMode } from './prefs';

/** 播报时间戳（HH:mm:ss）：让 aria-live 内容随每次变更而变化，读屏才会重播。 */
function announceStamp(): string {
  const pad = (n: number): string => String(n).padStart(2, '0');
  const now = new Date();
  return `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
}

/**
 * 系统设置页面容器（UI-08，wireframe §5）：
 * - 偏好即时生效并持久化 localStorage，无保存按钮（范围裁决：避免「已修改未保存」双态）；
 * - 每次变更 antd message「已应用」（2s）+ aria-live 播报；
 * - 「恢复默认」经 ConfirmDialog 二次确认后回出厂值；
 * - 不引入 Zustand（T06–T16 范围），键值语义见 prefs.ts。
 */
function SettingsPage() {
  const [prefs, setPrefs] = useState<SettingsPrefs>(() => loadPrefs());
  const [announcement, setAnnouncement] = useState('');
  const [resetOpen, setResetOpen] = useState(false);

  /** 变更已应用的统一反馈：message 2s + aria-live 播报（播报带时间戳保证内容变化）。 */
  const announceApplied = useCallback(() => {
    setAnnouncement(`已应用 ${announceStamp()}`);
    message.success({ content: '已应用', duration: 2 });
  }, []);

  const handleThemeChange = useCallback(
    (themeMode: ThemeMode) => {
      saveThemeMode(themeMode);
      setPrefs((prev) => ({ ...prev, themeMode }));
      announceApplied();
    },
    [announceApplied],
  );

  const handleSidebarCollapsedChange = useCallback(
    (sidebarCollapsed: boolean) => {
      saveSidebarCollapsed(sidebarCollapsed);
      setPrefs((prev) => ({ ...prev, sidebarCollapsed }));
      announceApplied();
    },
    [announceApplied],
  );

  const handleDensityChange = useCallback(
    (tableDensity: TableDensity) => {
      saveTableDensity(tableDensity);
      setPrefs((prev) => ({ ...prev, tableDensity }));
      announceApplied();
    },
    [announceApplied],
  );

  const handleReset = useCallback(() => {
    resetPrefs();
    setPrefs({ ...DEFAULT_PREFS });
    setResetOpen(false);
    setAnnouncement(`已恢复默认 ${announceStamp()}`);
    message.success({ content: '已恢复默认', duration: 2 });
  }, []);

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
