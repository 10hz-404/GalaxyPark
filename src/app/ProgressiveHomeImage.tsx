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

/** 按低清预览、响应式图片和原图的顺序展示首页照片。 */
export function ProgressiveHomeImage({ src, preview, image, sizes, mobileSizes, className }: ProgressiveHomeImageProps) {
  const [stage, setStage] = useState<"preview" | "intermediate" | "original">("preview");
  const [intermediateReady, setIntermediateReady] = useState(false);
  const [originalReady, setOriginalReady] = useState(false);

  const showIntermediate = useCallback(/** 低清阶段结束后允许加载响应式图片。 */ () => {
    setStage(/** 只允许从低清阶段前进，避免迟到的事件回退加载状态。 */ (current) => current === "preview" ? "intermediate" : current);
  }, []);

  const previewRef = useCallback(/** 检查 React 接管页面前浏览器是否已完成低清图请求。 */ (element: HTMLImageElement | null) => {
    if (element?.complete) showIntermediate();
  }, [showIntermediate]);

  /** 显示响应式图片并开始请求原图。 */
  function finishIntermediate() {
    setIntermediateReady(true);
    setStage("original");
  }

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
          onLoad={finishIntermediate}
          onError={/** 响应式图片不可用时直接尝试原图。 */ () => setStage("original")}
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
          onLoad={/** 原图加载成功后淡入。 */ () => setOriginalReady(true)}
        />
      ) : null}
    </div>
  );
}
