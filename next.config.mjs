import { hostname, networkInterfaces } from "node:os";
import { createMarkdownPlugin } from "./scripts/markdown.mjs";

/** 允许局域网和本机来源访问开发资源，随网络变化自动补充电脑地址。 */
function getAllowedDevOrigins() {
  const origins = [
    hostname(),
    "**.local",
    "10.*.*.*",
    "192.168.*.*",
    "169.254.*.*",
  ];
  for (let subnet = 16; subnet <= 31; subnet++) {
    origins.push(`172.${subnet}.*.*`);
  }
  for (const addresses of Object.values(networkInterfaces())) {
    for (const { address, family } of addresses ?? []) {
      if (family === "IPv4") origins.push(address);
    }
  }
  return origins;
}

/** @type {import('next').NextConfig} */
const nextConfig = {
  allowedDevOrigins: getAllowedDevOrigins(),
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
