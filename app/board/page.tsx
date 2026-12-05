import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import WorkCover from "@/components/WorkCover";
import BoardFeed from "./BoardFeed";
import { getFeed, getWorksWithPostCount } from "./queries";

export const metadata: Metadata = { title: "게시판 · BINGO" };

// 게시판 (담당: 남길). 기능 명세: app/board/README.md
// DB 조회는 로그인 쿠키를 읽으므로 <Suspense> 안에서 한다 (cacheComponents 규칙).
export default function BoardPage() {
  return (
    <main>
      <header className="sticky top-0 z-10 flex items-center justify-between border-b border-zinc-200 bg-background/95 px-4 py-3 backdrop-blur dark:border-zinc-800">
        <h1 className="text-lg font-bold">게시판</h1>
        <Link
          href="/board/new"
          className="rounded-full bg-foreground px-4 py-2 text-sm font-semibold text-background"
        >
          글쓰기
        </Link>
      </header>

      <Suspense fallback={<BoardSkeleton />}>
        <Board />
      </Suspense>
    </main>
  );
}

async function Board() {
  const [works, posts] = await Promise.all([getWorksWithPostCount(), getFeed()]);

  return (
    <>
      {/* 작품별 게시판 바로가기 */}
      {works.length > 0 && (
        <section aria-label="작품별 게시판" className="pt-4">
          <h2 className="px-4 text-sm font-semibold">작품별 게시판</h2>
          <ul className="flex gap-3 overflow-x-auto px-4 pt-3 pb-4">
            {works.map((work) => (
              <li key={work.id} className="w-20 shrink-0">
                <WorkCover work={work} size="md" href={`/board/work/${work.id}`} />
                <p className="mt-1.5 truncate text-xs font-medium">{work.title}</p>
                <p className="text-[11px] text-zinc-500">글 {work.post_count}</p>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* 전체 글 (전체 / 책 / 영화·드라마 필터) */}
      <BoardFeed posts={posts} />
    </>
  );
}

function BoardSkeleton() {
  return (
    <div className="animate-pulse" aria-busy>
      <div className="flex gap-3 px-4 pt-11 pb-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="aspect-[2/3] w-20 shrink-0 rounded-md bg-zinc-200 dark:bg-zinc-800" />
        ))}
      </div>
      {[0, 1, 2].map((i) => (
        <div key={i} className="space-y-2 border-t border-zinc-200 px-4 py-4 dark:border-zinc-800">
          <div className="h-4 w-1/3 rounded bg-zinc-200 dark:bg-zinc-800" />
          <div className="h-4 w-full rounded bg-zinc-200 dark:bg-zinc-800" />
          <div className="h-4 w-2/3 rounded bg-zinc-200 dark:bg-zinc-800" />
        </div>
      ))}
    </div>
  );
}
