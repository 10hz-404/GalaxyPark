import { readFile } from "node:fs/promises";
import path from "node:path";
import fg from "fast-glob";
import matter from "gray-matter";

let posts: Promise<PostFrontmatter[]> | undefined;

/** 加载项目文章的前置元数据并按日期整理。 */
async function readPosts() {
  const files = await fg("content/posts/*.md", {
    ignore: process.env.NODE_ENV === "production" ? ["**/*.dev.md"] : [],
  });
  const entries = await Promise.all(files.map(/** 将单篇 Markdown 的前置元数据规范化为项目列表使用的记录。 */ async (file): Promise<PostFrontmatter> => {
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

  return entries.sort(/** 将最新项目排在同一清单前面。 */ (a, b) => b.date.getTime() - a.date.getTime());
}

/** 获取项目文章清单并按运行环境决定是否复用缓存。 */
export function getPostList() {
  if (process.env.NODE_ENV === "development") return readPosts();
  return (posts ??= readPosts());
}

/** 按地址标识查询项目文章的前置元数据。 */
export async function getPostBySlug(slug: string) {
  return (await getPostList()).find(/** 精确匹配由文件名生成的文章地址。 */ (post) => post.slug === slug);
}

/** 提取静态生成所需的全部文章地址。 */
export async function getSlugs() {
  return (await getPostList()).map(/** 只保留文章记录的地址标识。 */ ({ slug }) => slug);
}
