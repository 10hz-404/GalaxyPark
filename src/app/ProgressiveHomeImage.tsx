"use client";

import { useCallback, useState } from "react";
import { ResponsiveImage } from "@/components/ResponsiveImage";
import type { WebImage } from "@/core/images";

interface ProgressiveHomeImageProps {
  src: string;
  preview: string;
  image: WebImage;
  sizes: string;
  mobileSizes: string;
  className: string;
}

export function ProgressiveHomeImage({ src, preview, image, sizes, mobileSizes, className }: ProgressiveHomeImageProps) {
  const [stage, setStage] = useState<"preview" | "intermediate" | "original">("preview");
  const [intermediateReady, setIntermediateReady] = useState(false);
  const [originalReady, setOriginalReady] = useState(false);

  const showIntermediate = useCallback(() => {
    setStage((current) => current === "preview" ? "intermediate" : current);
  }, []);

  const previewRef = useCallback((element: HTMLImageElement | null) => {
    // 预览图可能在浏览器接管静态页面之前已从缓存加载。
    if (element?.complete) showIntermediate();
  }, [showIntermediate]);

  return (
    <div className="contents xl:grid xl:grid-cols-1 xl:[&>*]:col-start-1 xl:[&>*]:row-start-1">
      {/* 静态站点直接提供构建生成的预览文件。 */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        ref={previewRef}
        src={preview}
        alt="Home - Galaxy Park"
        width={image.width}
        height={image.height}
        fetchPriority="high"
        decoding="async"
        className={className}
        onLoad={showIntermediate}
        onError={showIntermediate}
      />
      {stage !== "preview" ? (
        <ResponsiveImage
          src={src}
          image={image}
          alt=""
          sizes={sizes}
          mobileSizes={mobileSizes}
          eager
          className={`${className} z-10 motion-safe:transition-opacity motion-safe:duration-500 ${intermediateReady ? "opacity-100" : "opacity-0"}`}
          onLoad={() => {
            setIntermediateReady(true);
            setStage("original");
          }}
          onError={() => setStage("original")}
        />
      ) : null}
      {stage === "original" ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src}
          alt=""
          width={image.width}
          height={image.height}
          fetchPriority="low"
          decoding="async"
          className={`${className} z-20 motion-safe:transition-opacity motion-safe:duration-700 ${originalReady ? "opacity-100" : "opacity-0"}`}
          onLoad={() => setOriginalReady(true)}
        />
      ) : null}
    </div>
  );
}
