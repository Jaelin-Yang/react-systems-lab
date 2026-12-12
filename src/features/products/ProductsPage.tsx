import { Card } from 'antd';
import PageHeader from '@/components/PageHeader/PageHeader';

/** 商品管理页面容器（UI-02 占位；页面内容由 UI-06 实现）。 */
function ProductsPage() {
  return (
    <>
      <PageHeader title="商品管理" description="浏览与筛选演示数据集（共 5,000+ 件）" />
      <Card>
        <p>占位：页面内容将在 UI-06 实现，本任务只提供统一页面容器。</p>
      </Card>
    </>
  );
}

export default ProductsPage;
