import { Card, Typography } from 'antd';

/** Engineering Playground 页面容器（UI-02 占位；页面内容由 UI-07 实现）。 */
function PlaygroundPage() {
  return (
    <Card>
      <Typography.Title level={2}>Engineering Playground</Typography.Title>
      <Typography.Text type="secondary">
        占位：验证缓存、重试、渲染等工程模式的行为。页面内容将在 UI-07
        实现，本任务只提供统一页面容器。
      </Typography.Text>
    </Card>
  );
}

export default PlaygroundPage;
