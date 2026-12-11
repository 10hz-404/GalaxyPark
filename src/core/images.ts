import { readFile } from "node:fs/promises";
import path from "node:path";

interface ImageVariant {
  width: number;
  url: string;
}

export interface WebImage {
  width: number;
  height: number;
  variants: ImageVariant[];
  placeholder?: string;
  preview?: string;
  mobile?: {
    variants: ImageVariant[];
    placeholder: string;
  };
}

const manifestPath = path.join(process.cwd(), ".generated", "images.json");
let manifest: Promise<Record<string, WebImage>> | undefined;

/** 从构建产物读取响应式图片清单。 */
function readManifest() {
  return readFile(manifestPath, "utf8").then(
    /** 将原始 JSON 文本还原为按原图路径索引的清单。 */
    (json) => JSON.parse(json) as Record<string, WebImage>,
  );
}

/** 开发时重读图片清单，生产构建内复用同一份解析结果。 */
export function getWebImages() {
  if (process.env.NODE_ENV === "development") return readManifest();
  return (manifest ??= readManifest());
}
