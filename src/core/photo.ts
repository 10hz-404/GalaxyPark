import fg from "fast-glob";
import { readFile } from "node:fs/promises";
import { readPhotoUrls } from "../../scripts/photo-content.mjs";

let albums: Promise<Photo[]> | undefined;

async function readAlbums() {
  const files = await fg("content/photos/*.txt", {
    ignore: process.env.NODE_ENV === "production" ? ["**/*.dev.txt"] : [],
  });

  const photos = await Promise.all(
    files.map(async (file): Promise<Photo> => {
      const raw = await readFile(file, "utf8");
      const title = /\[title\]\s*\n"([^"]+)"/m.exec(raw)?.[1] ?? "";
      return {
        title,
        slug: title
          .toLowerCase()
          .replace(/\s+/g, "-")
          .replace(/[^a-z0-9-]/g, "")
          .replace(/-+/g, "-")
          .replace(/^-+|-+$/g, ""),
        date: /\[date\]\s*\n"([^"]+)"/m.exec(raw)?.[1] ?? "",
        content: /\[content\]\s*\n([\s\S]*)/m.exec(raw)?.[1]?.trim() ?? "",
        photoUrls: readPhotoUrls(raw),
      };
    }),
  );

  return photos.sort((a, b) => Date.parse(b.date) - Date.parse(a.date));
}

export function getPhotoList() {
  if (process.env.NODE_ENV === "development") return readAlbums();
  return (albums ??= readAlbums());
}

export async function getPhotoBySlug(slug: string) {
  return (await getPhotoList()).find((photo) => photo.slug === slug);
}
