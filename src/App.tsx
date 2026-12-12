import { Button, Card, Empty, Input, Space, Table, Tag, Typography } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import styles from './App.module.less';

const { Title, Text } = Typography;

/**
 * UI-01 Token 样式展示页（spec §8 第 6 项）：
 * 展示规范 §2 全量 Design Token 与 §5.3 统一交互状态。
 * 路由 / Sidebar / Header 属 UI-02，本页不做。
 * 所有样式引用 tokens.css 的 CSS 变量与 antdTheme，无硬编码色值。
 */

// 以下 value 列仅作标签文案（规范 token 值快照），不参与任何样式；
// 样式一律通过 `var(--token)` 引用。
const bluePalette: ReadonlyArray<readonly [string, string]> = [
  ['--blue-50', '#EFF6FF'],
  ['--blue-100', '#DBEAFE'],
  ['--blue-200', '#BFDBFE'],
  ['--blue-500', '#3B82F6'],
  ['--blue-600', '#2563EB'],
  ['--blue-700', '#1D4ED8'],
  ['--blue-800', '#1E40AF'],
];

const grayPalette: ReadonlyArray<readonly [string, string]> = [
  ['--gray-50', '#F9FAFB'],
  ['--gray-100', '#F3F4F6'],
  ['--gray-200', '#E5E7EB'],
  ['--gray-300', '#D1D5DB'],
  ['--gray-400', '#9CA3AF'],
  ['--gray-500', '#6B7280'],
  ['--gray-700', '#374151'],
  ['--gray-800', '#1F2937'],
  ['--gray-900', '#111827'],
];

const semanticColors: ReadonlyArray<readonly [string, string, string]> = [
  ['--color-primary', '#2563EB', '主色'],
  ['--color-text', '#1F2937', '主文字'],
  ['--color-text-secondary', '#6B7280', '次级文字'],
  ['--color-bg-page', '#F5F7FA', '页面背景'],
  ['--color-bg-card', '#FFFFFF', '卡片背景'],
  ['--color-border', '#E5E7EB', '边框'],
  ['--color-success', '#16A34A', '成功'],
  ['--color-warning', '#F59E0B', '警告'],
  ['--color-error', '#DC2626', '错误'],
  ['--color-info', '#2563EB', '信息'],
];

const statusChips: ReadonlyArray<readonly [string, string, string]> = [
  ['成功', '--color-success', '--color-success-bg'],
  ['警告', '--color-warning', '--color-warning-bg'],
  ['错误', '--color-error', '--color-error-bg'],
  ['信息', '--color-info', '--color-info-bg'],
  ['默认', '--color-default', '--color-default-bg'],
];

const panelColors: ReadonlyArray<readonly [string, string]> = [
  ['--panel-bg', '#0F172A'],
  ['--panel-text', '#CBD5E1'],
  ['--panel-text-dim', '#94A3B8'],
  ['--panel-success', '#4ADE80'],
  ['--panel-warning', '#FBBF24'],
  ['--panel-error', '#F87171'],
  ['--panel-info', '#60A5FA'],
  ['--panel-border', '#1E293B'],
];

const sidebarColors: ReadonlyArray<readonly [string, string]> = [
  ['--sidebar-bg', '#0F172A'],
  ['--sidebar-text', '#CBD5E1'],
  ['--sidebar-text-secondary', '#94A3B8'],
  ['--sidebar-hover-bg', '#1E293B'],
  ['--sidebar-selected-bg', '#2563EB'],
  ['--sidebar-selected-text', '#FFFFFF'],
  ['--sidebar-border', '#1E293B'],
  ['--sidebar-focus-ring', '#93C5FD'],
];

const fontSizes: ReadonlyArray<readonly [string, string, string]> = [
  ['--font-size-xs', '12px', '辅助 / 标签'],
  ['--font-size-sm', '13px', '次级正文 / 表格'],
  ['--font-size-base', '14px', '正文 / 控件'],
  ['--font-size-md', '16px', '卡片标题 / 区块标题'],
  ['--font-size-lg', '20px', '页标题'],
  ['--font-size-xl', '24px', '大标题'],
  ['--font-size-2xl', '30px', '统计大数字'],
];

const spaces: ReadonlyArray<readonly [string, string, string]> = [
  ['--space-1', '4px', '图标与文字'],
  ['--space-2', '8px', '紧凑元素间'],
  ['--space-3', '12px', '控件内间距'],
  ['--space-4', '16px', '卡片内边距、区块间距'],
  ['--space-5', '24px', '页面水平内边距'],
  ['--space-6', '32px', '大区块间距'],
  ['--space-7', '48px', '页面级留白'],
];

const radii: ReadonlyArray<readonly [string, string, string]> = [
  ['--radius-sm', '6px', '小控件'],
  ['--radius-md', '8px', '卡片 / 常规'],
  ['--radius-lg', '10px', '弹层'],
];

const shadows: ReadonlyArray<readonly [string, string]> = [
  ['--shadow-sm', '卡片 / 内嵌面板'],
  ['--shadow-md', 'Dropdown / Popover / Tooltip'],
  ['--shadow-lg', 'Modal / Drawer 面板'],
];

function Swatch({ token, value }: { token: string; value: string }) {
  return (
    <div className={styles.swatch}>
      <span className={styles.swatchColor} style={{ backgroundColor: `var(${token})` }} />
      <span className={styles.swatchMeta}>
        <code>{token}</code>
        <span>{value}</span>
      </span>
    </div>
  );
}

interface DemoRow {
  key: string;
  name: string;
  status: 'success' | 'warning' | 'default';
  qty: number;
}

const demoRows: DemoRow[] = [
  { key: '1', name: '✓ 机械键盘', status: 'success', qty: 12 },
  { key: '2', name: '人体工学椅', status: 'warning', qty: 3 },
  { key: '3', name: '显示器支架', status: 'default', qty: 0 },
];

const statusLabel: Record<DemoRow['status'], string> = {
  success: '在售',
  warning: '低库存',
  default: '下架',
};

const demoColumns: ColumnsType<DemoRow> = [
  { title: '商品', dataIndex: 'name' },
  {
    title: '状态',
    dataIndex: 'status',
    render: (status: DemoRow['status']) => <Tag color={status}>{statusLabel[status]}</Tag>,
  },
  { title: '库存', dataIndex: 'qty' },
];

function App() {
  return (
    <>
      <a className="skip-link" href="#main">
        跳转到主内容
      </a>
      <main id="main" className={styles.page}>
        <header className={styles.pageHeader}>
          <Title level={2}>UI-01 · Design Token 样式展示</Title>
          <Text className={styles.subtitle}>
            规范 §2 全量 Token 与 §5.3 统一交互状态 · 路由 / Sidebar / Header 属 UI-02
          </Text>
        </header>

        <div className={styles.grid}>
          <Card title="色板 · 主色蓝与中性灰（§2.1）">
            <div className={styles.swatchGrid}>
              {bluePalette.map(([token, value]) => (
                <Swatch key={token} token={token} value={value} />
              ))}
              {grayPalette.map(([token, value]) => (
                <Swatch key={token} token={token} value={value} />
              ))}
            </div>
          </Card>

          <Card title="语义色与状态浅底（§2.1 基线 / §2.2）">
            <div className={styles.swatchGrid}>
              {semanticColors.map(([token, value, label]) => (
                <Swatch key={token} token={token} value={`${value} ${label}`} />
              ))}
            </div>
            <div className={styles.chipRow} aria-label="状态浅底色">
              {statusChips.map(([label, fg, bg]) => (
                <span
                  key={label}
                  className={styles.statusChip}
                  style={{ backgroundColor: `var(${bg})`, color: `var(${fg})` }}
                >
                  {label}
                </span>
              ))}
            </div>
            <div className={styles.chipRow} aria-label="antd Tag 预设色">
              <Tag color="success">成功</Tag>
              <Tag color="warning">警告</Tag>
              <Tag color="error">错误</Tag>
              <Tag color="processing">信息</Tag>
              <Tag>默认</Tag>
            </div>
          </Card>

          <Card title="深色面板色板（§2.3）">
            <div className={styles.panelDemo}>
              <div>
                <span className={styles.panelSuccess}>✓ 实验通过</span>
                <span className={styles.panelDim}> 09:41:02 run start</span>
              </div>
              <div>
                <span className={styles.panelWarning}>⚠ 警告：缓存未命中</span>
              </div>
              <div>
                <span className={styles.panelError}>✗ Error: timeout</span>
                <span className={styles.panelInfo}> retry 1/3</span>
              </div>
            </div>
            <div className={styles.swatchGrid}>
              {panelColors.map(([token, value]) => (
                <Swatch key={token} token={token} value={value} />
              ))}
            </div>
          </Card>

          <Card title="侧栏 navy 色板（§2.4）">
            <div className={styles.sidebarDemo}>
              <div className={styles.sidebarItem}>实验列表</div>
              <div className={`${styles.sidebarItem} ${styles.sidebarItemActive}`}>Dashboard</div>
              <div className={styles.sidebarItem}>系统设置</div>
            </div>
            <div className={styles.swatchGrid}>
              {sidebarColors.map(([token, value]) => (
                <Swatch key={token} token={token} value={value} />
              ))}
            </div>
          </Card>

          <Card title="字体与字号刻度（§2.5）">
            {fontSizes.map(([token, px, usage]) => (
              <div key={token} className={styles.typeRow}>
                <span className={styles.typeMeta}>
                  {token} · {px}
                </span>
                <span className={styles.typeSample} style={{ fontSize: `var(${token})` }}>
                  快速棕色狐狸 {usage}
                </span>
              </div>
            ))}
            <div className={styles.typeRow}>
              <span className={styles.typeMeta}>--font-family-mono</span>
              <span className={styles.typeSample} style={{ fontFamily: 'var(--font-family-mono)' }}>
                const answer = 42; // 0123456789
              </span>
            </div>
            <div className={styles.typeRow}>
              <span className={styles.typeMeta}>tabular-nums</span>
              <span className={styles.typeSample} style={{ fontVariantNumeric: 'tabular-nums' }}>
                1,234.56 · 9,876.00
              </span>
            </div>
          </Card>

          <Card title="间距刻度（§2.6）">
            {spaces.map(([token, px, usage]) => (
              <div key={token} className={styles.spaceRow}>
                <span className={styles.spaceMeta}>
                  {token} · {px}
                </span>
                <span className={styles.spaceBar} style={{ width: `var(${token})` }} />
                <span className={styles.spaceUsage}>{usage}</span>
              </div>
            ))}
          </Card>

          <Card title="圆角三档（§2.7）">
            <div className={styles.boxRow}>
              {radii.map(([token, px, usage]) => (
                <div key={token} className={styles.boxCell}>
                  <span
                    className={styles.radiusBox}
                    style={{ borderRadius: `var(${token})` }}
                    aria-hidden="true"
                  />
                  <span className={styles.boxMeta}>
                    {token} · {px}（{usage}）
                  </span>
                </div>
              ))}
            </div>
            <p className={styles.note}>
              弹层 10px 经组件级 token 落地（Modal / Dropdown / Popover），Drawer 面板走全局规则。
            </p>
          </Card>

          <Card title="阴影三档（§2.9）">
            <div className={styles.boxRow}>
              {shadows.map(([token, usage]) => (
                <div key={token} className={styles.boxCell}>
                  <span
                    className={styles.shadowBox}
                    style={{ boxShadow: `var(${token})` }}
                    aria-hidden="true"
                  />
                  <span className={styles.boxMeta}>
                    {token}（{usage}）
                  </span>
                </div>
              ))}
            </div>
            <p className={styles.note}>
              卡片 = 1px 边框 + --shadow-sm（global.css 全局规则）；Header 无阴影（UI-02
              落地时遵守）。
            </p>
          </Card>

          <Card title="边框两档（§2.8）">
            <div className={styles.boxRow}>
              <div className={styles.boxCell}>
                <span
                  className={styles.borderBox}
                  style={{ borderColor: 'var(--border-color)' }}
                  aria-hidden="true"
                />
                <span className={styles.boxMeta}>--border-color（卡片 / 控件描边）</span>
              </div>
              <div className={styles.boxCell}>
                <span
                  className={styles.borderBox}
                  style={{ borderColor: 'var(--border-color-light)' }}
                  aria-hidden="true"
                />
                <span className={styles.boxMeta}>--border-color-light（最弱分割）</span>
              </div>
            </div>
          </Card>

          <Card className={styles.wide} title="交互状态 · 按钮 / 输入 / 焦点（§5.3）">
            <Space wrap>
              <Button type="primary">主按钮</Button>
              <Button>次按钮</Button>
              <Button type="text">文本按钮</Button>
              <Button type="primary" danger>
                危险按钮
              </Button>
              <Button type="primary" loading>
                加载中
              </Button>
              <Button disabled>禁用</Button>
              <Button type="primary" disabled>
                禁用主按钮
              </Button>
              <Button size="small">紧凑 24px</Button>
            </Space>
            <Space direction="vertical" className={styles.blockGap}>
              <Input placeholder="默认输入框（32px 高）" style={{ maxWidth: 280 }} />
              <Input placeholder="禁用输入框" disabled style={{ maxWidth: 280 }} />
            </Space>
            <p className={styles.note}>
              Hover：主按钮 → blue-700（#1D4ED8），次按钮底 → gray-50（#F9FAFB）；禁用态无 Hover。
              用 Tab 聚焦任意控件查看 :focus-visible 焦点环（2px var(--color-primary)，offset 2px，
              全局规则在 global.css）；系统开启「减弱动效」时时长自动收敛。
            </p>
          </Card>

          <Card className={styles.wide} title="表格选中行与状态（§5.3 Active / Empty）">
            <Table<DemoRow>
              columns={demoColumns}
              dataSource={demoRows}
              pagination={false}
              onRow={(_, index) => ({
                className: index === 0 ? styles.selectedRow : undefined,
              })}
            />
            <div className={styles.emptyRow}>
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description="空状态占位（antd Empty；专用 EmptyState / ErrorState 组件属 UI-03）"
              />
            </div>
            <p className={styles.note}>
              选中行 = blue-50 底 + 行内 ✓ 标记（不依赖颜色）。Loading / Success 提示与 EmptyState /
              ErrorState 完整规格随 UI-03 组件落地。
            </p>
          </Card>
        </div>
      </main>
    </>
  );
}

export default App;
