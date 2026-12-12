import { Card, message } from 'antd';
import ErrorState from '@/components/ErrorState/ErrorState';
import PageHeader from '@/components/PageHeader/PageHeader';

/** 商品管理页面容器（UI-02 占位；页面内容由 UI-06 实现）。 */
function ProductsPage() {
  return (
    <>
      <PageHeader title="商品管理" description="浏览与筛选演示数据集（共 5,000+ 件）" />
      <Card>
        <ErrorState
          title="商品列表加载失败"
          description="数据源暂时不可用，请稍后重试。"
          detail="GET /api/products → 500（占位演示，UI-06 接入真实请求）"
          onRetry={() => message.info('占位页面：真实请求由 UI-06 接入')}
        />
      </Card>
    </>
  );
}

export default ProductsPage;
