import { useCallback, useState } from 'react';
import { message } from 'antd';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import ConfirmDialog from '@/components/ConfirmDialog/ConfirmDialog';
import { DEFAULT_PREFS, usePrefsStore } from '@/stores/prefsStore';
import SettingsView from './SettingsView';
import { settingsPrefsSchema, type SettingsPrefsValues } from './settingsPrefsSchema';
import type { SettingsPrefs, TableDensity, ThemeMode } from './prefs';

/** 播报时间戳（HH:mm:ss）：让 aria-live 内容随每次变更而变化，读屏才会重播。 */
function announceStamp(): string {
  const pad = (n: number): string => String(n).padStart(2, '0');
  const now = new Date();
  return `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
}

/**
 * 系统设置页面容器（UI-08，wireframe §5；T20 裁定 4）：
 * - 表单走 RHF + Zod：单一 settingsPrefsSchema + 单 useForm（类型与校验同源），
 *   无提交按钮 —— 字段变更 setValue + trigger，校验通过即写 prefsStore（改动即生效）；
 * - 视图仍以 store 为单一事实源（与 Shell 侧栏同 store 联动），持久化见 prefsStore；
 * - 每次变更 antd message「已应用」（2s）+ aria-live 播报；
 * - 「恢复默认」= form.reset(DEFAULT_PREFS) + store 重置（ConfirmDialog 二次确认）。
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

  // T20 裁定 4：单 useForm、不做整体提交（会引入提交按钮、
  // 改变 UI-08 已验收交互）。resolver 挂单一 schema，mode onChange 仅影响
  // setValue 的默认校验时机（本页校验显式走 trigger）。
  const { setValue, trigger, reset, watch } = useForm<SettingsPrefsValues>({
    resolver: zodResolver(settingsPrefsSchema),
    defaultValues: prefs,
    mode: 'onChange',
  });

  /** 变更已应用的统一反馈：message 2s + aria-live 播报（播报带时间戳保证内容变化）。 */
  const announceApplied = useCallback(() => {
    setAnnouncement(`已应用 ${announceStamp()}`);
    message.success({ content: '已应用', duration: 2 });
  }, []);

  // 裁定 4 通路（三字段同构，字段名具体化以便 watch 按字面量收窄类型）：
  // antd 控件 onChange → setValue + trigger → 校验通过才写 store（watch 读回生效值）。
  const handleThemeChange = useCallback(
    (mode: ThemeMode) => {
      setValue('themeMode', mode);
      void trigger('themeMode').then((valid) => {
        if (!valid) return;
        setThemeMode(watch('themeMode'));
        announceApplied();
      });
    },
    [setValue, trigger, watch, setThemeMode, announceApplied],
  );

  const handleSidebarCollapsedChange = useCallback(
    (collapsed: boolean) => {
      setValue('sidebarCollapsed', collapsed);
      void trigger('sidebarCollapsed').then((valid) => {
        if (!valid) return;
        setSidebarCollapsed(watch('sidebarCollapsed'));
        announceApplied();
      });
    },
    [setValue, trigger, watch, setSidebarCollapsed, announceApplied],
  );

  const handleDensityChange = useCallback(
    (density: TableDensity) => {
      setValue('tableDensity', density);
      void trigger('tableDensity').then((valid) => {
        if (!valid) return;
        setTableDensity(watch('tableDensity'));
        announceApplied();
      });
    },
    [setValue, trigger, watch, setTableDensity, announceApplied],
  );

  const handleReset = useCallback(() => {
    // 裁定 4：恢复默认 = form.reset(defaultValues) + store 重置。
    reset(DEFAULT_PREFS);
    resetPrefs();
    setResetOpen(false);
    setAnnouncement(`已恢复默认 ${announceStamp()}`);
    message.success({ content: '已恢复默认', duration: 2 });
  }, [reset, resetPrefs]);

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
