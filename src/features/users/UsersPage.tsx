import { Card } from 'antd';
import PageHeader from '@/components/PageHeader/PageHeader';

/** 用户管理页面容器（UI-02 占位；页面内容由 UI-05 实现）。 */
function UsersPage() {
  return (
    <>
      <PageHeader title="用户管理" description="管理系统用户账号与权限状态" />
      <Card>
        <p>占位：页面内容将在 UI-05 实现，本任务只提供统一页面容器。</p>
      </Card>
    </>
  );
}

export default UsersPage;
