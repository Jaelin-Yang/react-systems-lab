import { Card, Typography } from 'antd';

/** 系统设置页面容器（UI-02 占位；页面内容由 UI-08 实现）。 */
function SettingsPage() {
  return (
    <Card>
      <Typography.Title level={2}>系统设置</Typography.Title>
      <Typography.Text type="secondary">
        占位：偏好即时生效并保存在本地。页面内容将在 UI-08 实现，本任务只提供统一页面容器。
      </Typography.Text>
    </Card>
  );
}

export default SettingsPage;
