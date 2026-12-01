import Link from "next/link";
import PostCard from "@/components/PostCard";
import { getDummyFeed } from "@/lib/dummy";

// 홈 피드 (담당: 준희). 지금은 lib/dummy.ts 더미 글로 UI만.
// DB 연결 시: getDummyFeed() → supabase.from('posts').select('*, author:profiles(*), work:works(*), comments(count)')
//            로 바꾸고, 그 부분을 <Suspense>로 감싼다 (cacheComponents 규칙)
export default function Home() {
  const posts = getDummyFeed();

  return (
    <main>
      <header className="flex items-center justify-between border-b border-zinc-200 px-4 py-3 dark:border-zinc-800">
        <div>
          <h1 className="text-xl font-extrabold tracking-tight">BINGO</h1>
          <p className="text-xs text-zinc-500">같은 작품, 다른 관점</p>
        </div>
        <Link
          href="/board/new"
          className="rounded-full bg-foreground px-4 py-2 text-sm font-semibold text-background"
        >
          글쓰기
        </Link>
      </header>

      <p className="bg-amber-50 px-4 py-2 text-xs text-amber-800 dark:bg-amber-950 dark:text-amber-200">
        더미 데이터로 보여 주는 화면이에요.
      </p>

      <section aria-label="최신 감상 글">
        {posts.map((post) => (
          <PostCard key={post.id} post={post} />
        ))}
      </section>
    </main>
  );
}
