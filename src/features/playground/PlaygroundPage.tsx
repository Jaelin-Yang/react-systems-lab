import { Card } from 'antd';
import PageHeader from '@/components/PageHeader/PageHeader';
import PageLoading from '@/components/PageLoading/PageLoading';

/** Engineering Playground 页面容器（UI-02 占位；页面内容由 UI-07 实现）。 */
function PlaygroundPage() {
  return (
    <>
      <PageHeader
        title="Engineering Playground"
        description="验证缓存、重试、渲染等工程模式的行为"
      />
      <Card>
        <PageLoading />
      </Card>
    </>
  );
}

export default PlaygroundPage;
