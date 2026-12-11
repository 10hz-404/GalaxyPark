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

function readManifest() {
  return readFile(manifestPath, "utf8").then(
    (json) => JSON.parse(json) as Record<string, WebImage>,
  );
}

export function getWebImages() {
  if (process.env.NODE_ENV === "development") return readManifest();
  return (manifest ??= readManifest());
}
