import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ResponsiveImage } from "@/components/ResponsiveImage";
import { getWebImages } from "@/core/images";
import { getPhotoBySlug, getPhotoList } from "@/core/photo";
import { OriginalPhotoViewer } from "./OriginalPhotoViewer";

interface Props {
  params: Promise<{ slug: string }>;
}

/** 从相册标题和正文生成页面元数据。 */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const photo = await getPhotoBySlug(slug);

  if (!photo) return { title: "Galaxy Park" };
  return {
    title: `${photo.title} - Galaxy Park`,
    description: photo.content.slice(0, 100),
  };
}

/** 列出静态导出需要预渲染的相册地址。 */
export async function generateStaticParams() {
  return (await getPhotoList()).map(/** 将相册地址标识转换为动态路由参数。 */ ({ slug }) => ({ slug }));
}

/** 渲染相册说明和支持原图查看的响应式照片。 */
export default async function PhotoPage({ params }: Props) {
  const { slug } = await params;
  const [photo, images] = await Promise.all([getPhotoBySlug(slug), getWebImages()]);
  if (!photo) return notFound();

  return (
    <div className="flex flex-col xl:flex-row">
      <div
        lang="zh-CN"
        className="flex flex-col w-full xl:w-1/3 pr-0 xl:pr-5 mb-8 xl:mb-0 xl:sticky xl:top-[100px] xl:h-[calc(100vh-140px)]"
      >
        <h1 className="mb-2 text-3xl">{photo.title}</h1>
        <div className="mb-6 text-sm">{photo.date}</div>
        <p className="leading-relaxed whitespace-pre-line">{photo.content}</p>
      </div>

      <OriginalPhotoViewer animateLoading={process.env.ENABLE_ORIGINAL_PHOTO_LOADING_ANIMATION !== "0"}>
        {photo.photoUrls.map(/** 保持相册文本中的顺序并标记原图地址。 */ (url, index) => (
          <button
            key={`${url}-${index}`}
            type="button"
            data-original-photo={url}
            data-original-placeholder={images[url]?.placeholder}
            aria-haspopup="dialog"
            aria-label={`查看原图：${photo.title}，第 ${index + 1} 张`}
            className="block w-full cursor-zoom-in focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--glxp-yellow)] [&>picture]:block"
          >
            <ResponsiveImage
              src={url}
              image={images[url]}
              alt={`${photo.title}-${index + 1}`}
              sizes="(min-width: 1360px) 854px, (min-width: 1280px) calc(66.67vw - 53.33px), (min-width: 496px) 448px, calc(100vw - 48px)"
              className="block w-full h-auto bg-white/10 shadow-lg"
              eager={index === 0}
            />
          </button>
        ))}
      </OriginalPhotoViewer>
    </div>
  );
}
