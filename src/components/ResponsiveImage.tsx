import type { ReactEventHandler } from "react";
import type { WebImage } from "@/core/images";

interface ResponsiveImageProps {
  src: string;
  image?: WebImage;
  alt: string;
  sizes: string;
  mobileSizes?: string;
  className?: string;
  eager?: boolean;
  onLoad?: ReactEventHandler<HTMLImageElement>;
  onError?: ReactEventHandler<HTMLImageElement>;
}

/** 将构建生成的图片候选转换为带宽度描述符的 srcset。 */
function buildSrcSet(variants: WebImage["variants"] | undefined) {
  return variants?.map(/** 建立实际文件 URL 和像素宽度的对应关系。 */ ({ url, width }) => `${url} ${width}w`).join(", ");
}

/** 使用构建生成的图片候选和原图地址渲染原生 picture。 */
export function ResponsiveImage({
  src,
  image,
  alt,
  sizes,
  mobileSizes,
  className,
  eager = false,
  onLoad,
  onError,
}: ResponsiveImageProps) {
  const srcSet = buildSrcSet(image?.variants);
  const mobileSrcSet = buildSrcSet(image?.mobile?.variants);

  return (
    <picture>
      {mobileSizes && mobileSrcSet ? (
        <source media="(max-width: 1279.98px)" type="image/jpeg" srcSet={mobileSrcSet} sizes={mobileSizes} />
      ) : null}
      {srcSet ? <source type="image/webp" srcSet={srcSet} sizes={sizes} /> : null}
      {/* 静态导出直接提供预生成的响应式图片。 */}
      <img
        src={src}
        alt={alt}
        width={image?.width}
        height={image?.height}
        loading={eager ? "eager" : "lazy"}
        fetchPriority={eager ? "high" : undefined}
        decoding="async"
        className={className}
        onLoad={onLoad}
        onError={onError}
      />
    </picture>
  );
}
