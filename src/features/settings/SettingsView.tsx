import { Button, Card, Radio, Select, Switch, Tag } from 'antd';
import PageHeader from '@/components/PageHeader/PageHeader';
import { DENSITY_OPTIONS, densityLabel } from './prefs';
import type { SettingsPrefs, TableDensity, ThemeMode } from './prefs';
import styles from './SettingsView.module.less';

interface SettingsViewProps {
  prefs: SettingsPrefs;
  /** 变更播报（aria-live="polite"，spec §6）。 */
  announcement: string;
  onThemeChange: (themeMode: ThemeMode) => void;
  onSidebarCollapsedChange: (collapsed: boolean) => void;
  onDensityChange: (density: TableDensity) => void;
  onReset: () => void;
}

/** 预览用主题文案（深色未实现，跟随系统当前呈现浅色）。 */
function themePreviewLabel(themeMode: ThemeMode): string {
  return themeMode === 'system' ? '跟随系统（当前浅色）' : '浅色';
}

/**
 * 系统设置展示层（线框 §5）：PageHeader（恢复默认）→ 双栏（左表单 / 右预览）→
 * 底部持久化说明。≥1200px 双栏，平板起单栏且预览置底（DOM 顺序保证）；
 * 状态分支均可被 SSR 测试直接渲染，容器逻辑见 SettingsPage。
 */
function SettingsView({
  prefs,
  announcement,
  onThemeChange,
  onSidebarCollapsedChange,
  onDensityChange,
  onReset,
}: SettingsViewProps) {
  return (
    <>
      <PageHeader
        title="系统设置"
        description="偏好即时生效并保存在本地"
        actions={<Button onClick={onReset}>恢复默认</Button>}
      />
      <p className={styles.srOnly} aria-live="polite">
        {announcement}
      </p>

      <div className={styles.columns}>
        <Card>
          <h2 className={styles.cardTitle}>偏好设置</h2>

          <section className={styles.group} aria-labelledby="settings-appearance-title">
            <h3 className={styles.groupTitle} id="settings-appearance-title">
              外观
            </h3>
            <div className={styles.field}>
              <span className={styles.label} id="settings-theme-label">
                主题模式
              </span>
              <Radio.Group
                value={prefs.themeMode}
                onChange={(event) => onThemeChange(event.target.value as ThemeMode)}
                aria-labelledby="settings-theme-label"
              >
                <Radio value="light">浅色</Radio>
                <Radio value="dark" disabled>
                  深色 <Tag className={styles.planTag}>规划中</Tag>
                </Radio>
                <Radio value="system">跟随系统</Radio>
              </Radio.Group>
            </div>
          </section>

          <section className={styles.group} aria-labelledby="settings-layout-title">
            <h3 className={styles.groupTitle} id="settings-layout-title">
              布局
            </h3>
            <div className={styles.field}>
              <div className={styles.fieldHead}>
                <span className={styles.label}>默认折叠侧栏</span>
                <Switch
                  aria-label="默认折叠侧栏"
                  checked={prefs.sidebarCollapsed}
                  onChange={onSidebarCollapsedChange}
                />
              </div>
              <p className={styles.hint}>影响新会话的初始状态</p>
            </div>
            <div className={styles.field}>
              <div className={styles.fieldHead}>
                <span className={styles.label}>表格密度</span>
                <Select
                  aria-label="表格密度"
                  className={styles.densitySelect}
                  value={prefs.tableDensity}
                  onChange={onDensityChange}
                  options={DENSITY_OPTIONS.map(({ value, label }) => ({ value, label }))}
                />
              </div>
              <p className={styles.hint}>映射表格行高（紧凑 / 默认 / 宽松）</p>
            </div>
          </section>

          <p className={styles.status}>全部即时生效并持久化</p>
        </Card>

        <Card>
          <h2 className={styles.cardTitle}>效果预览</h2>
          <div className={styles.previewList}>
            <div className={styles.previewItem}>
              <div className={styles.previewHead}>
                <span className={styles.previewLabel}>当前主题</span>
                <span className={styles.previewValue}>{themePreviewLabel(prefs.themeMode)}</span>
              </div>
            </div>
            <div className={styles.previewItem}>
              <div className={styles.previewHead}>
                <span className={styles.previewLabel}>侧栏</span>
                <span className={styles.previewValue}>
                  {prefs.sidebarCollapsed ? '折叠' : '展开'}
                </span>
              </div>
              <div className={styles.miniShell} aria-hidden="true">
                <div
                  className={`${styles.miniSidebar} ${
                    prefs.sidebarCollapsed ? styles.miniSidebarCollapsed : ''
                  }`}
                />
                <div className={styles.miniMain}>
                  <div className={styles.miniHeader} />
                  <div className={styles.miniLine} />
                  <div className={`${styles.miniLine} ${styles.miniLineShort}`} />
                </div>
              </div>
            </div>
            <div className={styles.previewItem}>
              <div className={styles.previewHead}>
                <span className={styles.previewLabel}>表格密度</span>
                <span className={styles.previewValue}>{densityLabel(prefs.tableDensity)}</span>
              </div>
              <div className={styles.densityDemo} data-density={prefs.tableDensity}>
                <div className={styles.densityRow}>
                  <span>名称</span>
                  <span>状态</span>
                </div>
                <div className={styles.densityRow}>
                  <span>演示条目 A</span>
                  <span>启用</span>
                </div>
                <div className={styles.densityRow}>
                  <span>演示条目 B</span>
                  <span>停用</span>
                </div>
              </div>
            </div>
          </div>
        </Card>
      </div>

      <p className={styles.footerNote}>偏好保存在 localStorage，清除站点数据将丢失</p>
    </>
  );
}

export default SettingsView;
