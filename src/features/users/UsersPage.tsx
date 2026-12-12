import { Card, Typography } from 'antd';

/** 用户管理页面容器（UI-02 占位；页面内容由 UI-05 实现）。 */
function UsersPage() {
  return (
    <Card>
      <Typography.Title level={2}>用户管理</Typography.Title>
      <Typography.Text type="secondary">
        占位：管理系统用户账号与权限状态。页面内容将在 UI-05 实现，本任务只提供统一页面容器。
      </Typography.Text>
    </Card>
  );
}

export default UsersPage;
