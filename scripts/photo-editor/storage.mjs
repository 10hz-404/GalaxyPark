import { createWriteStream } from "node:fs";
import { link, mkdir, readFile, readdir, rename, rm, rmdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { pipeline } from "node:stream/promises";
import sharp from "sharp";
import { photoSlugFromTitle, readPhotoSlug } from "../photo-content.mjs";

const maxPhotoBytes = 100 * 1024 * 1024;
const formats = { jpeg: "jpg", png: "png", webp: "webp", gif: "gif" };

export class InputError extends Error {}

/** 读取并校验创建草稿所需的组图字段。 */
export async function readAlbumInput(request) {
  if (!request.headers["content-type"]?.startsWith("application/json")) {
    throw new InputError("请通过编辑页提交组图。");
  }
  const chunks = [];
  let bytes = 0;
  for await (const chunk of request) {
    bytes += chunk.length;
    if (bytes > 128 * 1024) throw new InputError("组图文字太长，请缩短后重试。");
    chunks.push(chunk);
  }

  let input;
  try {
    input = JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    throw new InputError("组图表单格式有误。");
  }

  const { title, date, content, total } = input ?? {};
  if (typeof title !== "string" || !title.trim() || /[\r\n]/.test(title)) {
    throw new InputError("请输入一行相册标题。");
  }
  if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
      !Number.isFinite(Date.parse(date)) || new Date(date).toISOString().slice(0, 10) !== date) {
    throw new InputError("请选择有效的拍摄日期。");
  }
  if (typeof content !== "string" || !Number.isSafeInteger(total) || total < 1) {
    throw new InputError("请至少添加一张图片。");
  }
  return { title: title.trim(), date, content: content.trim(), total };
}

/** 按用户选定的顺序写入一张原图，并根据文件内容确定扩展名。 */
export async function receivePhoto(request, draft, index) {
  if (index !== draft.photos.length || index >= draft.total) {
    throw new InputError("图片顺序有误，请重新生成。");
  }
  const size = Number(request.headers["content-length"]);
  if (!Number.isSafeInteger(size) || size < 1 || size > maxPhotoBytes) {
    throw new InputError("每张图片必须小于或等于 100 MiB。");
  }

  const file = path.join(draft.directory, String(index));
  try {
    await pipeline(request, createWriteStream(file, { flags: "wx" }));
    const metadata = await sharp(file).metadata().catch(/** 把 Sharp 无法识别的文件统一交给图片格式校验。 */ () => null);
    const extension = metadata?.format === "heif" && metadata.compression === "av1"
      ? "avif"
      : Object.hasOwn(formats, metadata?.format) && formats[metadata.format];
    if (!metadata?.width || !metadata.height || !extension) {
      throw new InputError(`第 ${index + 1} 张图片格式无效。支持 JPG、PNG、WebP、GIF 和 AVIF。`);
    }
    draft.photos.push({ file, name: `${index + 1}.${extension}` });
  } catch (error) {
    await rm(file, { force: true });
    throw error;
  }
}

/** 同时检查成品目录和内容文件，预约一个未被使用的相册编号。 */
async function reserveDirectory(photosRoot, albumsRoot) {
  const names = (await Promise.all([readdir(photosRoot), readdir(albumsRoot)])).flat();
  let number = Math.max(0, ...names
    .filter(/** 只让纯数字目录和编号文本参与编号计算。 */ (name) => /^\d+(?:\.txt)?$/i.test(name))
    .map(/** 将数字目录名和组图文件名转换为同一种编号。 */ (name) => Number.parseInt(name, 10))
    .filter(Number.isSafeInteger));

  while (number < Number.MAX_SAFE_INTEGER) {
    const id = String(++number);
    const directory = path.join(photosRoot, id);
    try {
      await mkdir(directory);
      return { id, directory };
    } catch (error) {
      if (error.code !== "EEXIST") throw error;
    }
  }
  throw new InputError("没有可用的相册编号。");
}

/** 将写入完成的草稿发布为照片目录和可读取的相册文件。 */
export async function publishDraft(draft, photosRoot, albumsRoot) {
  if (draft.photos.length !== draft.total) throw new InputError("还有图片没有写入。");
  const { id, directory } = await reserveDirectory(photosRoot, albumsRoot);
  const moved = [];
  try {
    const albumFiles = (await readdir(albumsRoot)).filter(/** 只检查可能定义相册别名的文本文件。 */ (file) => file.endsWith(".txt"));
    const existingSlugs = new Set(await Promise.all(albumFiles.map(/** 取出已有相册的地址标识以避免重复。 */ async (file) =>
      readPhotoSlug(await readFile(path.join(albumsRoot, file), "utf8")))));
    const baseSlug = (photoSlugFromTitle(draft.title).slice(0, 80).replace(/-+$/, "") || "album") + "-" + id;
    let slug = baseSlug;
    for (let suffix = 2; existingSlugs.has(slug); suffix++) slug = `${baseSlug}-${suffix}`;

    const urls = draft.photos.map(/** 按拖拽后的顺序生成带引号的相册图片路径。 */ ({ name }) => JSON.stringify(`/photos/${id}/${name}`));
    const descriptor = [
      "[title]", JSON.stringify(draft.title), "[slug]", JSON.stringify(slug),
      "[date]", JSON.stringify(draft.date), "[photos]", urls.join(",\n"), "[content]", draft.content, "",
    ].join("\n");
    const stagedDescriptor = path.join(draft.directory, "album.txt");
    await writeFile(stagedDescriptor, descriptor, "utf8");
    for (const photo of draft.photos) {
      const target = path.join(directory, photo.name);
      await rename(photo.file, target);
      moved.push(target);
    }
    // 图片齐全后才公开文本；硬链接保证同名文件不会被覆盖。
    await link(stagedDescriptor, path.join(albumsRoot, `${id}.txt`));
    return { id, slug, imagesPath: `public/photos/${id}/`, albumPath: `content/photos/${id}.txt` };
  } catch (error) {
    await Promise.all(moved.map(/** 回滚已移入成品目录的原图。 */ (file) => rm(file, { force: true })));
    await rmdir(directory);
    throw error;
  }
}
