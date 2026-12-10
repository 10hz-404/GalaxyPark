import { readFile } from "node:fs/promises";
import path from "node:path";
import fg from "fast-glob";
import matter from "gray-matter";

let posts: Promise<PostFrontmatter[]> | undefined;

async function readPosts() {
  const files = await fg("content/posts/*.md", {
    ignore: process.env.NODE_ENV === "production" ? ["**/*.dev.md"] : [],
  });
  const entries = await Promise.all(files.map(async (file): Promise<PostFrontmatter> => {
    const { data } = matter(await readFile(file, "utf8"));

    return {
      ...data,
      date: new Date(data.date),
      pid: data.pid,
      content: "",
      author: ["Clover"],
      categories: data.categories?.split(",") ?? [],
      more: "",
      slug: path.basename(file, ".md"),
      tags: data.tags?.split(",") ?? [],
      title: data.title,
      cover: data.cover,
    };
  }));

  return entries.sort((a, b) => b.date.getTime() - a.date.getTime());
}

export function getPostList() {
  if (process.env.NODE_ENV === "development") return readPosts();
  return (posts ??= readPosts());
}

export async function getPostBySlug(slug: string) {
  return (await getPostList()).find((post) => post.slug === slug);
}

export async function getSlugs() {
  return (await getPostList()).map(({ slug }) => slug);
}
