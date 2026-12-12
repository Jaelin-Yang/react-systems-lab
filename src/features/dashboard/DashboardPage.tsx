import { Card } from 'antd';
import PageHeader from '@/components/PageHeader/PageHeader';

/** Dashboard 页面容器（UI-02 占位；页面内容由 UI-04 实现）。 */
function DashboardPage() {
  return (
    <>
      <PageHeader title="Dashboard" description="查看平台核心指标的概况页" />
      <Card>
        <p>占位：页面内容将在 UI-04 实现，本任务只提供统一页面容器。</p>
      </Card>
    </>
  );
}

export default DashboardPage;
