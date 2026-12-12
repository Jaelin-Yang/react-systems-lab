import { Card, Typography } from 'antd';

/** 商品管理页面容器（UI-02 占位；页面内容由 UI-06 实现）。 */
function ProductsPage() {
  return (
    <Card>
      <Typography.Title level={2}>商品管理</Typography.Title>
      <Typography.Text type="secondary">
        占位：浏览与筛选演示数据集（共 5,000+ 件）。页面内容将在 UI-06
        实现，本任务只提供统一页面容器。
      </Typography.Text>
    </Card>
  );
}

export default ProductsPage;
