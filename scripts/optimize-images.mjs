import { createHash, randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdir, readFile, readdir, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { readPhotoUrls } from "./photo-content.mjs";

const publicDir = path.resolve("public");
const outputUrl = "/_images";
const outputDir = path.join(publicDir, outputUrl);
const manifestPath = path.resolve(".generated/images.json");
const production = !process.argv.includes("--dev");
const albumsDir = path.resolve("content/photos");
const homeUrl = "/content/Home.jpeg";

const albums = (await readdir(albumsDir)).filter(
  /** 构建生产站点时排除仅供本地调试的相册。 */
  (file) => file.endsWith(".txt") && !(production && file.endsWith(".dev.txt")),
);
const widthsByUrl = new Map([
  [homeUrl, new Set([640, 960, 1280, 1600, 1920, 2560, 3200, 4000])],
  ["/content/AboutMe.JPG", new Set([300, 600, 900])],
]);

for (const file of albums) {
  const urls = readPhotoUrls(await readFile(path.join(albumsDir, file), "utf8"));
  for (const [index, url] of urls.entries()) {
    if (!url.startsWith("/photos/")) continue;
    const widths = widthsByUrl.get(url) ?? new Set();
    for (const width of [480, 864, 1440, 1920]) widths.add(width);
    if (index === 0) {
      for (const width of [224, 448, 672]) widths.add(width);
    }
    widthsByUrl.set(url, widths);
  }
}

await mkdir(outputDir, { recursive: true });
await mkdir(path.dirname(manifestPath), { recursive: true });

// 单张原片可能有数十 MB，限制并发解码数量。
const entries = [...widthsByUrl];
const manifest = Object.create(null);
const usedFiles = new Set();
let generated = 0;

/** 按目标尺寸生成图片变体，并复用已有的内容指纹文件。 */
async function writeVariants(image, input, width, widths, format, quality) {
  const jpeg = format === "jpeg";
  const options = jpeg ? { quality, mozjpeg: true, progressive: true } : { quality, effort: 4 };
  const settings = jpeg ? `jpeg:${quality}:mozjpeg:progressive` : `webp:${quality}:effort4:srgb`;
  const fingerprint = createHash("sha256")
    .update(input)
    .update(`${settings}:${sharp.versions.sharp}`)
    .digest("hex")
    .slice(0, 20);
  const variants = [];

  for (const size of [...new Set([...widths].map(/** 根据原图宽度裁掉无法生成的更大尺寸。 */ (value) => Math.min(value, width)))].sort(/** 将候选宽度按升序写入清单。 */ (a, b) => a - b)) {
    const name = `${fingerprint}-${size}.${jpeg ? "jpg" : "webp"}`;
    const target = path.join(outputDir, name);
    if (!existsSync(target)) {
      const temp = `${target}.${randomUUID()}.tmp`;
      try {
        await image
          .clone()
          .autoOrient()
          .resize({ width: size, withoutEnlargement: true })
          .toFormat(format, options)
          .toFile(temp);
        await rename(temp, target);
        generated++;
      } finally {
        await rm(temp, { force: true });
      }
    }
    usedFiles.add(name);
    variants.push({ width: size, url: `${outputUrl}/${name}` });
  }

  return variants;
}

/** 读取本地原图并为各页面准备尺寸、变体和占位图。 */
async function optimize([url, widths]) {
  const source = path.resolve(publicDir, "." + url);
  if (!source.startsWith(publicDir + path.sep)) {
    throw new Error(`无效的本地图片路径 ${url}`);
  }

  try {
    const input = await readFile(source);
    const image = sharp(input);
    const metadata = await image.metadata();
    const { width, height } = metadata.autoOrient;
    const entry = { width, height, variants: [] };
    manifest[url] = entry;

    if (url.startsWith("/photos/")) {
      const placeholder = await image.clone().autoOrient()
        .resize({ width: 24, height: 24, fit: "inside", withoutEnlargement: true })
        .webp({ quality: 40 }).toBuffer();
      entry.placeholder = `data:image/webp;base64,${placeholder.toString("base64")}`;
    }

    // 保留动图播放和格式兼容性。
    if ((metadata.pages ?? 1) > 1) return;

    entry.variants = await writeVariants(image, input, width, widths, "webp", url === homeUrl ? 86 : 82);

    if (url === homeUrl) {
      // 旋转后的长边在高像素密度手机上容易选中大图，单独限制移动端的候选尺寸。
      const mobile = await writeVariants(image, input, width, [640, 960, 1280, 1440], "jpeg", 73);
      const [preview] = await writeVariants(image, input, width, [600], "jpeg", 60);
      const thumbnail = await image.clone().autoOrient().resize({ width: 144, withoutEnlargement: true })
        .webp({ quality: 44 }).toBuffer();
      entry.preview = preview.url;
      entry.mobile = { variants: mobile, placeholder: `data:image/webp;base64,${thumbnail.toString("base64")}` };
    }
  } catch (error) {
    throw new Error(`无法生成图片 ${url}`, { cause: error });
  }
}

let position = 0;
await Promise.all(
  Array.from({ length: 3 }, /** 从共享序号领取下一张原图，限制同时解码的数量。 */ async () => {
    while (position < entries.length) await optimize(entries[position++]);
  }),
);

const temporaryManifest = `${manifestPath}.${randomUUID()}.tmp`;
await writeFile(temporaryManifest, JSON.stringify(manifest));
await rename(temporaryManifest, manifestPath);

for (const name of await readdir(outputDir)) {
  if (/^[a-f0-9]{20}-\d+\.(?:webp|jpg)$/.test(name) && !usedFiles.has(name)) {
    await rm(path.join(outputDir, name), { force: true });
  }
}

console.log(`已检查 ${entries.length} 张图片，生成 ${generated} 个响应式图片版本。`);
