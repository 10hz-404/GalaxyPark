import { spawn } from "node:child_process";
import { createWriteStream } from "node:fs";
import { link, mkdir, mkdtemp, readFile, readdir, rename, rm, rmdir, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import path from "node:path";
import { pipeline } from "node:stream/promises";
import { fileURLToPath, pathToFileURL } from "node:url";
import sharp from "sharp";
import { photoSlugFromTitle, readPhotoSlug } from "./photo-content.mjs";

const maxPhotoBytes = 100 * 1024 * 1024;
const formats = { jpeg: "jpg", png: "png", webp: "webp", gif: "gif" };
const assets = {
  "/": ["index.html", "text/html; charset=utf-8"],
  "/app.js": ["app.js", "text/javascript; charset=utf-8"],
  "/styles.css": ["styles.css", "text/css; charset=utf-8"],
};

class InputError extends Error {}

function json(response, status, value) {
  response.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
  response.end(JSON.stringify(value));
}

async function readAlbumInput(request) {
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

async function receivePhoto(request, draft, index) {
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
    const metadata = await sharp(file).metadata().catch(() => null);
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

async function reserveDirectory(photosRoot, albumsRoot) {
  const names = (await Promise.all([readdir(photosRoot), readdir(albumsRoot)])).flat();
  let number = Math.max(0, ...names
    .filter((name) => /^\d+(?:\.txt)?$/i.test(name))
    .map((name) => Number.parseInt(name, 10))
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

async function publishDraft(draft, photosRoot, albumsRoot) {
  if (draft.photos.length !== draft.total) throw new InputError("还有图片没有写入。");
  const { id, directory } = await reserveDirectory(photosRoot, albumsRoot);
  const moved = [];
  try {
    const albumFiles = (await readdir(albumsRoot)).filter((file) => file.endsWith(".txt"));
    const existingSlugs = new Set(await Promise.all(albumFiles.map(async (file) =>
      readPhotoSlug(await readFile(path.join(albumsRoot, file), "utf8")))));
    const baseSlug = (photoSlugFromTitle(draft.title).slice(0, 80).replace(/-+$/, "") || "album") + "-" + id;
    let slug = baseSlug;
    for (let suffix = 2; existingSlugs.has(slug); suffix++) slug = `${baseSlug}-${suffix}`;

    const urls = draft.photos.map(({ name }) => JSON.stringify(`/photos/${id}/${name}`));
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
    await Promise.all(moved.map((file) => rm(file, { force: true })));
    await rmdir(directory);
    throw error;
  }
}

export async function startPhotoEditor({ root = fileURLToPath(new URL("../", import.meta.url)), port = 0 } = {}) {
  const photosRoot = path.resolve(root, "public/photos");
  const albumsRoot = path.resolve(root, "content/photos");
  const stagingRoot = path.resolve(root, ".generated");
  await Promise.all([photosRoot, albumsRoot, stagingRoot].map((directory) => mkdir(directory, { recursive: true })));
  const drafts = new Map();
  const pages = new Map(await Promise.all(Object.entries(assets).map(async ([route, [file, type]]) =>
    [route, { type, body: await readFile(new URL(`./photo-editor/${file}`, import.meta.url)) }])));

  async function discardDraft(token, draft) {
    drafts.delete(token);
    await rm(draft.directory, { recursive: true, force: true }).catch((error) => {
      console.error("无法清理组图临时目录", error);
    });
  }

  let origin;
  const server = createServer(async (request, response) => {
    const { method, url, headers } = request;
    if (`http://${headers.host}` !== origin || (headers.origin && headers.origin !== origin)) {
      json(response, 403, { error: "请从本机编辑页访问。" });
      return;
    }
    const route = url?.split("?", 1)[0];
    if (method === "GET" && pages.has(route)) {
      const { type, body } = pages.get(route);
      response.writeHead(200, {
        "Content-Type": type,
        "Cache-Control": "no-store",
        "Content-Security-Policy": "default-src 'self'; img-src blob:; frame-ancestors 'none'",
      });
      response.end(body);
      return;
    }

    try {
      if (method === "POST" && route === "/api/drafts") {
        const input = await readAlbumInput(request);
        const directory = await mkdtemp(path.join(stagingRoot, "photo-editor-"));
        const token = path.basename(directory).slice("photo-editor-".length);
        drafts.set(token, { ...input, directory, photos: [], busy: false });
        json(response, 201, { token });
        return;
      }

      const match = /^\/api\/drafts\/([a-zA-Z0-9]+)(?:\/(photos\/(\d+)|finish))?$/.exec(route);
      const draft = drafts.get(match?.[1]);
      if (!draft) {
        json(response, 404, { error: "这组临时图片已不存在，请重新生成。" });
        return;
      }
      const [, token, action, index] = match;
      if (draft.busy) throw new InputError("这组图片正在写入，请稍后重试。");
      draft.busy = true;
      try {
        if (method === "PUT" && index !== undefined) {
          await receivePhoto(request, draft, Number(index));
          json(response, 200, {});
        } else if (method === "POST" && action === "finish") {
          const result = await publishDraft(draft, photosRoot, albumsRoot);
          await discardDraft(token, draft);
          json(response, 201, result);
        } else if (method === "DELETE" && !action) {
          await discardDraft(token, draft);
          json(response, 200, {});
        } else {
          json(response, 405, { error: "无效的组图操作。" });
        }
      } finally {
        draft.busy = false;
      }
    } catch (error) {
      if (!(error instanceof InputError)) console.error("生成组图失败", error);
      if (!response.destroyed) json(response, error instanceof InputError ? 400 : 500, {
        error: error instanceof InputError ? error.message : "写入失败，请查看启动窗口并重试。",
      });
    }
  });
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, "127.0.0.1", resolve);
  });
  origin = `http://127.0.0.1:${server.address().port}`;
  return { server, url: `${origin}/` };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { url } = await startPhotoEditor();
  console.log(`组图编辑器已启动 ${url}\n关闭此窗口即可停止编辑器。`);
  if (process.argv.includes("--open")) {
    const browser = spawn("explorer.exe", [url], { stdio: "ignore", windowsHide: true });
    browser.on("error", () => console.log(`请在浏览器打开 ${url}`));
    browser.unref();
  }
}
