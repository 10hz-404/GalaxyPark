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
  const srcSet = image?.variants
    .map(({ url, width }) => `${url} ${width}w`)
    .join(", ");
  const mobileSrcSet = image?.mobile?.variants
    .map(({ url, width }) => `${url} ${width}w`)
    .join(", ");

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
