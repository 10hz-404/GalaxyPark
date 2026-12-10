import Link from "next/link";
import { getPostList } from "@/core/post";

const dateFormatter = new Intl.DateTimeFormat("en", {
  year: "numeric",
  month: "long",
  day: "numeric",
});

export async function PostList() {
  const postsByYear = new Map<number, PostFrontmatter[]>();
  for (const post of await getPostList()) {
    const year = post.date.getFullYear();
    const entries = postsByYear.get(year);
    if (entries) entries.push(post);
    else postsByYear.set(year, [post]);
  }

  return (
    <div lang="blog">
      {[...postsByYear].map(([year, posts]) => (
        <section aria-label={String(year)} key={year}>
          <div className="relative h-20 -z-10">
            <span className="absolute font-bold text-transparent -left-12 top-4 text-9xl text-stroke-hex-aaa opacity-10">
              {year}
            </span>
          </div>
          <ul>
            {posts.map((post) => (
              <li key={post.slug}>
                <Link
                  href={`/posts/${post.slug}`}
                  prefetch={false}
                  className="flex gap-2 mt-2 mb-6 opacity-60 hover:opacity-100"
                >
                  <div className="flex items-center gap-2">
                    <time className="inline-block w-[130px] text-sm whitespace-nowrap">
                      {Number.isNaN(post.date.getTime()) ? "Invalid Date" : dateFormatter.format(post.date)}
                    </time>
                  </div>
                  <div className="text-lg leading-5">
                    <span>{post.title}</span>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
