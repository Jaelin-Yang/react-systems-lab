import { Button, Card, message } from 'antd';
import EmptyState from '@/components/EmptyState/EmptyState';
import PageHeader from '@/components/PageHeader/PageHeader';

/** 用户管理页面容器（UI-02 占位；页面内容由 UI-05 实现）。 */
function UsersPage() {
  return (
    <>
      <PageHeader title="用户管理" description="管理系统用户账号与权限状态" />
      <Card>
        <EmptyState
          title="暂无用户"
          reason="系统中还没有任何用户，可先创建第一个用户账号。"
          action={
            <Button
              type="primary"
              onClick={() => message.info('占位页面：新建用户表单由 UI-05 实现')}
            >
              新建用户
            </Button>
          }
        />
      </Card>
    </>
  );
}

export default UsersPage;
