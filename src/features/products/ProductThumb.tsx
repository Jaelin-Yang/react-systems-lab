import { useState } from 'react';
import { PictureOutlined } from '@ant-design/icons';
import styles from './ProductThumb.module.less';

interface ProductThumbProps {
  src: string;
  alt: string;
  /** 占位尺寸：行内 40 / Drawer 160（固定尺寸，失败不改行高，spec §4.3）。 */
  size: 40 | 160;
}

/**
 * 商品缩略图（spec：图片懒加载 + 失败统一占位）：
 * `loading="lazy"` 懒加载；失败切换为 `--gray-100` 底 + `PictureOutlined` 占位，
 * 占位与图片同尺寸（40×40 / 160×160），行高与版式不因失败变化。
 */
function ProductThumb({ src, alt, size }: ProductThumbProps) {
  // 记录失败的 src 而非布尔标记：src 变化时失败状态自然失效，
  // 无需 effect 重置（列表行复用 / 抽屉复用同一组件）。
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const failed = failedSrc === src;

  if (failed) {
    return (
      <span
        className={size === 160 ? styles.placeholderLg : styles.placeholder}
        role="img"
        aria-label={`${alt}（图片加载失败）`}
      >
        <PictureOutlined aria-hidden="true" />
      </span>
    );
  }

  return (
    <img
      className={size === 160 ? styles.thumbLg : styles.thumb}
      src={src}
      alt={alt}
      loading="lazy"
      decoding="async"
      onError={() => setFailedSrc(src)}
    />
  );
}

export default ProductThumb;
