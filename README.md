# Galaxy Park

Galaxy Park 是一个个人摄影与项目档案站。摄影相册来自文本文件，项目文章使用 Markdown。Next.js 在构建阶段生成静态站点，生产环境可以直接部署 `out/`。

## 本地开发

当前锁定的 Next.js 需要 Node.js 20.9 或更新版本。pnpm 版本见 `package.json` 的 `packageManager`。

```bash
pnpm install --frozen-lockfile
pnpm dev
pnpm lint
```

电脑可打开 [本地开发站点](http://localhost:3000)。同一局域网内的手机使用 `pnpm dev` 控制台显示的「手机局域网」地址。

照片原文件放在 `public/photos/`，相册的标题、日期和照片顺序由 `content/photos/*.txt` 控制。新增照片和更新相册后，在运行中的开发环境可以执行 `pnpm optimize-images`，然后刷新页面。构建会自动生成响应式图片。移动端首页使用渐进式 JPEG，其余响应式图片使用 WebP。

线上相册列表和详情使用响应式图片。点击详情照片时，浏览器才会请求原片。缩略图还没到时，弹窗会先使用构建时嵌入页面的低清预览。

## 项目结构

| 路径 | 用途 |
| --- | --- |
| `src/app/` | Next.js 路由、站点布局及路由专用组件 |
| `src/components/` | 页面共享的导航、图片、统计和交互组件 |
| `src/core/` | 相册、文章及图片清单的服务端读取 |
| `content/photos/`、`content/posts/` | 相册文本与项目 Markdown |
| `scripts/markdown.mjs`、`scripts/optimize-images.mjs` | Markdown 构建设置与图片预处理 |
| `scripts/photo-editor.mjs`、`scripts/photo-editor/` | 本机组图编辑器的 HTTP 入口、界面与写入逻辑 |
| `.generated/images.json`、`public/_images/` | 图片构建清单与变体，可用构建命令重新生成 |

## 内容维护

### 新增并发布组图

1. 首次使用先运行 `pnpm install --frozen-lockfile`。双击项目根目录的 `打开组图编辑器.cmd`，在打开的本机网页填写标题、拍摄日期和内容。
2. 添加图片并拖动排序，第一张是封面。点「生成组图」，页面会给出 `public/photos/<编号>/` 和 `content/photos/<编号>.txt`，原图按顺序编号。
3. 可选在本地运行 `pnpm build` 检查相册和响应式图片生成结果。
4. 将这两个路径提交并推送到 `master`。Vercel 会自动构建和发布。部署完成后在站点的摄影页打开新相册检查。

项目文章放在 `content/posts/*.md`，文件名决定文章地址。文件开头的 Front Matter 用于标题、发布日期和页面描述。

### 构建环境变量

| 构建变量 | 默认值 | 行为 |
| --- | --- | --- |
| `HOME_IMAGE_MODE` | `progressive` | 首页依次加载低清预览、响应式高清图和原图。设置为 `bandwidth` 时，首页只请求一张响应式主图。 |
| `ENABLE_ORIGINAL_PHOTO_LOADING_ANIMATION` | `1` | 设置为 `0` 时，查看原图会显示静态预览和顶部加载进度条，并停用故障扭曲和原图淡入。 |
| `ENABLE_SITE_ANALYTICS` | 未设置 | 生产构建中设置为 `1` 时，同时启用 Vercel Web Analytics 和 Microsoft Clarity。 |

本地可用 `.env.local` 设置变量。修改后重启开发服务或重新构建站点。

## 构建和部署

```bash
pnpm lint
pnpm build
```

Vercel 按 `vercel.json` 执行 `pnpm build`。该命令先运行 Sharp 生成图片变体，再通过 Webpack 构建并静态导出。项目文章的 Markdown 插件接入了 Webpack，因此开发与构建命令都显式保留 `--webpack`。

将完整的 `out/` 目录部署到静态服务器。带内容指纹的 `/_images/` 和 `/_next/static/` 适合一年缓存，HTML 以及未带指纹的原始资源使用短缓存或重新验证。Vercel 会读取 `vercel.json` 中的缓存规则。自建服务器可使用以下 Nginx 配置片段，替换 `root` 为实际目录，并保留已配置的 MIME 映射。

```nginx
root /var/www/galaxypark/out;
index index.html;

gzip on;
gzip_vary on;
gzip_types text/css text/plain application/javascript application/json image/svg+xml;

location ~ ^/(_images|_next/static)/ {
    try_files $uri =404;
    add_header Cache-Control "public, max-age=31536000, immutable";
}

location / {
    try_files $uri $uri.html $uri/ =404;
    add_header Cache-Control "no-cache";
}

error_page 404 /404.html;

location = /24ef9d194f073a60d27e4308f082dbbc.txt {
    add_header Content-Disposition 'attachment; filename="24ef9d194f073a60d27e4308f082dbbc.txt"';
}
```
