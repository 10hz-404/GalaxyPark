import { createMarkdownPlugin } from "./scripts/markdown.mjs";

/** @type {import('next').NextConfig} */
const nextConfig = {
  output: "export",
  images: {
    unoptimized: true,
  },
  reactCompiler: true,
  /** 保留静态导出配置，并在 Webpack 处理项目文章时加入 Markdown 插件。 */
  webpack(config) {
    config.plugins.push(createMarkdownPlugin());
    return config;
  },
};

export default nextConfig;
