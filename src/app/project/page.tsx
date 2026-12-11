import { PostList } from "@/components/Post";

/** 输出项目页的导航容器和文章列表。 */
export default function ProjectRoute() {
  return (
    <div className="container mx-auto slide-enter-content">
      <PostList />
    </div>
  );
}
