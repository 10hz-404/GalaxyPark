import type { CSSProperties } from "react";
import Footer from "@/components/Footer";
import { ResponsiveImage } from "@/components/ResponsiveImage";
import { getWebImages } from "@/core/images";
import { HomeImageFrame } from "./HomeImageFrame";
import { ProgressiveHomeImage } from "./ProgressiveHomeImage";

// 所有加载层共用样式，禁止主图选中、拖动和触屏长按菜单。
const heroClassName = "pointer-events-none select-none [-webkit-user-drag:none] [-webkit-touch-callout:none] absolute left-1/2 top-1/2 w-(--home-mobile-width) h-auto -translate-1/2 rotate-90 object-contain max-w-none xl:static xl:w-full xl:h-auto xl:translate-none xl:rotate-0";

/** 根据构建环境为首页选择渐进或省带宽的图片加载模式。 */
export default async function Home() {
  const src = "/content/Home.jpeg";
  const image = (await getWebImages())[src];
  const aspectRatio = image ? image.width / image.height : undefined;
  // 视觉尺寸使用锁定的高度，原生图片候选仍由可解析的 sizes 决定。
  const viewportHeight = "var(--home-viewport-height, 100svh)";
  const mobileWidth = aspectRatio ? `min(${viewportHeight}, ${aspectRatio * 100}vw)` : viewportHeight;
  const mobileSizes = aspectRatio ? `min(100svh, ${aspectRatio * 100}vw)` : "100svh";
  const sizes = "(min-width: 1423px) 1280px, 90vw";
  const progressive = (process.env.HOME_IMAGE_MODE ?? "progressive") === "progressive";

  return (
    <>
      <HomeImageFrame>
        <div
          className="relative isolate w-full h-[var(--home-viewport-height,100svh)] overflow-hidden select-none xl:h-auto xl:max-w-[90vw]"
          style={{ "--home-mobile-width": mobileWidth } as CSSProperties}
        >
          {image?.mobile?.placeholder ? (
            <div
              aria-hidden="true"
              className="absolute left-1/2 top-1/2 -z-10 w-(--home-mobile-width) -translate-1/2 rotate-90 bg-cover bg-center blur-xs xl:inset-0 xl:w-full xl:h-full xl:translate-none xl:rotate-0 xl:blur-xl"
              style={{ aspectRatio, backgroundImage: `url(${image.mobile.placeholder})` }}
            />
          ) : null}
          {progressive && image?.preview ? (
            <ProgressiveHomeImage
              src={src}
              image={image}
              preview={image.preview}
              sizes={sizes}
              mobileSizes={mobileSizes}
              className={heroClassName}
            />
          ) : (
            <ResponsiveImage
              src={src}
              image={image}
              alt="Home - Galaxy Park"
              sizes={sizes}
              mobileSizes={mobileSizes}
              className={heroClassName}
              eager
            />
          )}
        </div>
      </HomeImageFrame>
      <div className="hidden xl:block">
        <Footer />
      </div>
    </>
  );
}
