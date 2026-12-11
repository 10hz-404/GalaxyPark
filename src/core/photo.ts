import fg from "fast-glob";
import { readFile } from "node:fs/promises";
import { parsePhotoAlbum } from "../../scripts/photo-content.mjs";

let albums: Promise<Photo[]> | undefined;

/** 读取相册文件并按拍摄日期倒序排列。 */
async function readAlbums() {
  const files = await fg("content/photos/*.txt", {
    ignore: process.env.NODE_ENV === "production" ? ["**/*.dev.txt"] : [],
  });

  const photos = await Promise.all(
    files.map(/** 按相册文件格式读取单条记录。 */ async (file) => parsePhotoAlbum(await readFile(file, "utf8"))),
  );

  return photos.sort(/** 将最新拍摄的相册放在列表前面。 */ (a, b) => Date.parse(b.date) - Date.parse(a.date));
}

/** 提供相册索引，开发时允许刷新后读到新内容。 */
export function getPhotoList() {
  if (process.env.NODE_ENV === "development") return readAlbums();
  return (albums ??= readAlbums());
}

/** 根据相册地址标识查找详情。 */
export async function getPhotoBySlug(slug: string) {
  return (await getPhotoList()).find(/** 精确匹配该相册的规范地址。 */ (photo) => photo.slug === slug);
}
