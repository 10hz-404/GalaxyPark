import { getWebImages } from "@/core/images";
import { getPhotoList } from "@/core/photo";
import MasonryGrid from "./MasonryGrid";

/** 准备摄影页需要的相册和封面尺寸。 */
export default async function Gallery() {
  const [photos, images] = await Promise.all([getPhotoList(), getWebImages()]);
  return <MasonryGrid photos={photos} images={images} />;
}
