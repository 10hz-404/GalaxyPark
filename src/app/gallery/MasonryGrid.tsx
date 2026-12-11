import Link from "next/link";
import type { CSSProperties } from "react";
import { ResponsiveImage } from "@/components/ResponsiveImage";
import type { WebImage } from "@/core/images";
import styles from "./gallery.module.css";

interface MasonryGridProps {
  photos: Photo[];
  images: Record<string, WebImage>;
}

/** 为相册封面计算移动端双列位置并按原顺序输出。 */
export default function MasonryGrid({ photos, images }: MasonryGridProps) {
  const columns = [
    { height: 0, count: 0 },
    { height: 0, count: 0 },
  ];

  const nominalCoverWidth = 160;
  const mobileGap = 8;
  const covers = photos.map(/** 将每张封面放到当前较短的一列。 */ (photo) => {
    const [coverUrl] = photo.photoUrls;
    const image = images[coverUrl];
    const aspectRatio = image ? image.width / image.height : 1.5;
    // 用等宽卡片的相对高度排列两列，实际像素位置由容器宽度确定。
    const [left, right] = columns.map(/** 用基准宽度和间距估算两列的当前总高度。 */ ({ height, count }) => height * nominalCoverWidth + count * mobileGap);
    const columnIndex = left <= right ? 0 : 1;
    const column = columns[columnIndex];
    const top = column.height;
    const row = column.count;

    column.height += 1 / aspectRatio;
    column.count++;

    return { photo, coverUrl, image, aspectRatio, columnIndex, top, row };
  });

  return (
    <div className={styles.orderedGrid}>
      <div
        aria-hidden="true"
        className={styles.mobileSpacer}
        style={{
          "--left-height": columns[0].height,
          "--left-gaps": Math.max(0, columns[0].count - 1),
          "--right-height": columns[1].height,
          "--right-gaps": Math.max(0, columns[1].count - 1),
        } as CSSProperties}
      />
      {covers.map(/** 根据预先计算的位置输出可进入相册的封面。 */ ({ photo, coverUrl, image, aspectRatio, columnIndex, top, row }, index) => (
        <div
          key={photo.slug}
          className={`${styles.cover} ${styles.animateIn}`}
          style={{
            "--delay": `${index * 100}ms`,
            "--mobile-column": columnIndex,
            "--mobile-top": top,
            "--mobile-row": row,
          } as CSSProperties}
        >
          <Link
            href={`/photo/${photo.slug}`}
            prefetch={false}
            className="relative block overflow-hidden group rounded-2xl bg-white/10"
            style={{ aspectRatio }}
          >
            {coverUrl ? (
              <ResponsiveImage
                src={coverUrl}
                image={image}
                alt={photo.title}
                sizes="(min-width: 1280px) 237px, (min-width: 768px) 139px, (min-width: 496px) 212px, calc(50vw - 36px)"
                className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-110"
                eager={index === 0}
              />
            ) : null}
            <div className="absolute inset-0 flex flex-col justify-end p-6 transition-opacity duration-300 opacity-0 bg-linear-to-t from-black/80 via-black/20 to-transparent group-hover:opacity-100 group-focus-visible:opacity-100">
              <h3 className="text-lg font-bold text-white transition-transform duration-300 translate-y-4 group-hover:translate-y-0 group-focus-visible:translate-y-0">
                {photo.title}
              </h3>
              <p className="mt-1 text-sm transition-transform duration-300 delay-75 translate-y-4 text-white/80 group-hover:translate-y-0 group-focus-visible:translate-y-0">
                {photo.date}
              </p>
            </div>
          </Link>
        </div>
      ))}
    </div>
  );
}
