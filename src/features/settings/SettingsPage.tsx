import { Card } from 'antd';
import PageHeader from '@/components/PageHeader/PageHeader';

/** 系统设置页面容器（UI-02 占位；页面内容由 UI-08 实现）。 */
function SettingsPage() {
  return (
    <>
      <PageHeader title="系统设置" description="偏好即时生效并保存在本地" />
      <Card>
        <p>占位：页面内容将在 UI-08 实现，本任务只提供统一页面容器。</p>
      </Card>
    </>
  );
}

export default SettingsPage;
