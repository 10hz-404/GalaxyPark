import { spawn } from "node:child_process";
import { mkdir, mkdtemp, readFile, rm } from "node:fs/promises";
import { createServer } from "node:http";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { InputError, publishDraft, readAlbumInput, receivePhoto } from "./photo-editor/storage.mjs";

const assets = {
  "/": ["index.html", "text/html; charset=utf-8"],
  "/app.js": ["app.js", "text/javascript; charset=utf-8"],
  "/styles.css": ["styles.css", "text/css; charset=utf-8"],
};

/** 发送不进入浏览器缓存的编辑器 API 响应。 */
function json(response, status, value) {
  response.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
  response.end(JSON.stringify(value));
}

/** 启动本地组图编辑器并返回服务实例和实际地址。 */
export async function startPhotoEditor({ root = fileURLToPath(new URL("../", import.meta.url)), port = 0 } = {}) {
  const photosRoot = path.resolve(root, "public/photos");
  const albumsRoot = path.resolve(root, "content/photos");
  const stagingRoot = path.resolve(root, ".generated");
  await Promise.all(
    [photosRoot, albumsRoot, stagingRoot].map(
      /** 确保图片、相册文本和草稿的根目录都已存在。 */
      (directory) => mkdir(directory, { recursive: true }),
    ),
  );
  const drafts = new Map();
  const pages = new Map(await Promise.all(
    Object.entries(assets).map(
      /** 预读编辑页资源，避免每次请求都重新读盘。 */
      async ([route, [file, type]]) => {
        const body = await readFile(new URL(`./photo-editor/${file}`, import.meta.url));
        return [route, { type, body }];
      },
    ),
  ));

  /** 注销草稿并清理其临时文件。 */
  async function discardDraft(token, draft) {
    drafts.delete(token);
    await rm(draft.directory, { recursive: true, force: true }).catch(/** 记录清理失败原因以便在启动窗口排查。 */ (error) => {
      console.error("无法清理组图临时目录", error);
    });
  }

  let origin;

  /** 校验请求来源并分发编辑器静态资源和组图写入操作。 */
  async function handleRequest(request, response) {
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
      // 同一份草稿串行写入，避免上传、删除和发布同时修改照片列表。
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
  }

  const server = createServer(handleRequest);
  await new Promise(/** 等待回环监听就绪，并把绑定错误交给启动调用方。 */ (resolve, reject) => {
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
    browser.on("error", /** 系统无法打开浏览器时显示可手动输入的地址。 */ () => console.log(`请在浏览器打开 ${url}`));
    browser.unref();
  }
}
