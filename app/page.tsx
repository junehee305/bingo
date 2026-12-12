import { Suspense } from "react";
import Link from "next/link";
import NotificationBell from "@/components/NotificationBell";
import PostCard from "@/components/PostCard";
import { getFeed } from "@/app/board/queries";
import PullToRefresh from "@/app/board/PullToRefresh";

// 홈 피드 (담당: 준희). 실제 DB 글을 최신순으로 보여 준다.
// 조회는 남길의 게시판 조회 함수(app/board/queries.ts의 getFeed: 최신순 20개)를 가져다 쓴다.
// 로그인 쿠키를 읽으므로 <Suspense> 안에서 조회한다 (cacheComponents 규칙).
// TODO: 정렬 기준은 임시로 최신순. 홈 피드 방향(추천순 등)이 정해지면 바꾸고 아래 "최신순" 문구도 고친다.
export default function Home() {
  return (
    <main>
      <header className="flex items-center justify-between border-b border-zinc-200 px-4 py-3 dark:border-zinc-800">
        <div>
          <h1 className="text-xl font-extrabold tracking-tight">BINGO</h1>
          <p className="text-xs text-zinc-500">같은 작품, 다른 관점</p>
        </div>
        <div className="flex items-center gap-2">
          {/* (하연 추가) 알림 종: 안 읽은 알림 수, 누르면 /notifications */}
          <NotificationBell />
          <Link
            href="/board/new"
            className="rounded-full bg-foreground px-4 py-2 text-sm font-semibold text-background"
          >
            글쓰기
          </Link>
        </div>
      </header>

      <p className="px-4 py-2 text-xs text-zinc-500">
        최신순
      </p>

      {/* (남길 추가) 아래로 당겨서 새로고침 + 다른 화면 · 탭에 갔다 오면 새 글 불러오기 (app/board/PullToRefresh.tsx) */}
      <PullToRefresh>
        <Suspense fallback={<FeedSkeleton />}>
          <Feed />
        </Suspense>
      </PullToRefresh>
    </main>
  );
}

async function Feed() {
  const posts = await getFeed();

  if (posts.length === 0) {
    return (
      <p className="px-4 py-16 text-center text-sm text-zinc-500">
        아직 글이 없어요. 첫 감상을 남겨 보세요.
      </p>
    );
  }

  return (
    <section aria-label="최신 감상 글">
      {posts.map((post) => (
        <PostCard key={post.id} post={post} from="home" />
      ))}
    </section>
  );
}

function FeedSkeleton() {
  return (
    <div className="animate-pulse" aria-busy>
      {[0, 1, 2].map((i) => (
        <div key={i} className="space-y-2 border-b border-zinc-200 px-4 py-4 dark:border-zinc-800">
          <div className="h-4 w-1/3 rounded bg-zinc-200 dark:bg-zinc-800" />
          <div className="h-4 w-full rounded bg-zinc-200 dark:bg-zinc-800" />
          <div className="h-4 w-2/3 rounded bg-zinc-200 dark:bg-zinc-800" />
        </div>
      ))}
    </div>
  );
}
