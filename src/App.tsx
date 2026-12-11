import { Button, Card, Space, Tag, Typography } from 'antd';
import styles from './App.module.less';

const { Title, Paragraph, Text } = Typography;

/**
 * T04 展示页：全局样式 + antd 主题的最小示例。
 * 完整页面布局（Sidebar/Header/路由）属 T05，此处仅展示基础组件用法。
 */
function App() {
  return (
    <div className={styles.page}>
      <header className={styles.pageHeader}>
        <Title level={2}>React Systems Lab</Title>
        <Text className={styles.subtitle}>T04 · 全局样式与 Ant Design 主题</Text>
      </header>

      <section className={styles.grid} aria-label="基础组件示例">
        <Card title="Button">
          <Space wrap>
            <Button type="primary">主按钮</Button>
            <Button>默认按钮</Button>
            <Button type="text">文本按钮</Button>
            <Button danger>危险按钮</Button>
          </Space>
        </Card>

        <Card title="Typography">
          <Title level={4}>标题层级</Title>
          <Paragraph>
            主文字 <Text code>#1F2937</Text>，用于正文内容。
          </Paragraph>
          <Text type="secondary">次级文字 #6B7280，用于辅助说明。</Text>
        </Card>

        <Card title="状态色（Design Token）">
          <Space>
            <Tag color="success">成功 #16A34A</Tag>
            <Tag color="warning">警告 #F59E0B</Tag>
            <Tag color="error">错误 #DC2626</Tag>
          </Space>
        </Card>
      </section>
    </div>
  );
}

export default App;
