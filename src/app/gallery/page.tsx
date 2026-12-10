import { getWebImages } from "@/core/images";
import { getPhotoList } from "@/core/photo";
import MasonryGrid from "./MasonryGrid";

export default async function Gallery() {
  const [photos, images] = await Promise.all([getPhotoList(), getWebImages()]);
  return <MasonryGrid photos={photos} images={images} />;
}
