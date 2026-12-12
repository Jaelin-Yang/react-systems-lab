import { Card, Typography } from 'antd';

/** Dashboard 页面容器（UI-02 占位；页面内容由 UI-04 实现）。 */
function DashboardPage() {
  return (
    <Card>
      <Typography.Title level={2}>Dashboard</Typography.Title>
      <Typography.Text type="secondary">
        占位：查看平台核心指标的概况页。页面内容将在 UI-04 实现，本任务只提供统一页面容器。
      </Typography.Text>
    </Card>
  );
}

export default DashboardPage;
