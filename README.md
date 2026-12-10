# Galaxy Park

Galaxy Park 是一个使用 Next.js 静态导出的个人摄影和博客网站。

## 本地开发

```bash
pnpm install --frozen-lockfile
pnpm dev
pnpm lint
```

电脑可打开 [本地开发站点](http://localhost:3000)。同一局域网内的手机使用 `pnpm dev` 控制台显示的「手机局域网」地址。

照片原文件放在 `public/photos/`，相册的标题、日期和照片顺序由 `content/photos/*.txt` 控制。新增照片和更新相册后，在运行中的开发环境可以执行 `pnpm optimize-images`，然后刷新页面。构建会自动生成响应式图片。移动端首页使用渐进式 JPEG，其余响应式图片使用 WebP。

### 新增并发布组图

1. 首次使用先运行 `pnpm install --frozen-lockfile`。双击项目根目录的 `打开组图编辑器.cmd`，在打开的本机网页填写标题、拍摄日期和内容。
2. 添加图片并拖动排序，第一张是封面。点「生成组图」，页面会给出 `public/photos/<编号>/` 和 `content/photos/<编号>.txt`，原图按顺序编号。
3. 可选在本地运行 `pnpm build` 检查相册和响应式图片生成结果。
4. 将这两个路径提交并推送到 `master`。Vercel 会自动构建和发布。部署完成后在站点的摄影页打开新相册检查。

### 首页主图加载模式

`HOME_IMAGE_MODE` 默认为 `progressive`，首页依次显示低清预览、响应式高清图和原图。需要节省带宽时，在项目根目录的 `.env.local` 或构建环境中设置 `HOME_IMAGE_MODE=bandwidth`，首页只请求一张响应式主图。更改后重启开发服务或重新构建静态站点。

## 构建和部署

```bash
pnpm build
```

站点统计默认关闭。需要启用 Vercel Web Analytics 和 Microsoft Clarity 时，在构建环境中设置 `ENABLE_SITE_ANALYTICS=1` 后重新部署。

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
