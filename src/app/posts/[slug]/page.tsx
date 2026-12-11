import type { Metadata } from "next";
import { WrapperPost } from "@/components/WrapperPost";
import { getPostBySlug, getSlugs } from "@/core/post";
import dayjs from "dayjs";
import { notFound } from "next/navigation";

interface Props {
  params: Promise<{
    slug: string;
  }>;
}

/** 使用文章元数据生成页面标题、描述和分享标题。 */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;

  const post = await getPostBySlug(slug);
  const { title } = post ?? {};
  const rawTitle = "Galaxy Park";

  const metadata: Metadata = {
    title: rawTitle,
    keywords: [],
    description: post?.description,
  };

  if (title) {
    metadata.title = `${title} - ${rawTitle}`;
    metadata.openGraph = { title: metadata.title };
  }

  return metadata;
}

/** 列出静态构建需要生成的文章详情。 */
export async function generateStaticParams() {
  const slugs = await getSlugs();
  return slugs.map(/** 将文章文件名转换为动态路由参数。 */ (slug) => ({ slug }));
}

/** 加载指定地址对应的已编译 Markdown 模块。 */
async function getPost(slug: string) {
  try {
    return await import(`@/../content/posts/${slug}.md`);
  } catch (err) {
    console.error(err);
    return undefined;
  }
}

/** 渲染文章标题、日期和正文。 */
export default async function PostPage(props: Props) {
  const { slug } = await props.params;
  const postModule = await getPost(slug);

  if (!postModule) return notFound();

  const { default: MarkdownView, frontmatter } = postModule;

  /** 按指定语言格式化文章日期。 */
  function getLocaleString(date: Date | string, lang: string) {
    return dayjs(date).toDate().toLocaleString(lang, { dateStyle: "medium" });
  }

  return (
    <div lang="zh-CN" className="mx-auto xl:max-w-4xl">
      <div className="mb-8 prose">
        <h1 className="text-4xl">{frontmatter.title}</h1>
        <p className="opacity-50">{getLocaleString(frontmatter.date, "en")}</p>
      </div>
      <WrapperPost>
        <MarkdownView />
      </WrapperPost>
    </div>
  );
}
