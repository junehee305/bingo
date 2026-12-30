import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import PullToRefresh from "./PullToRefresh";
import { getMyBookmarks, getMyRatings, getWorksWithPostCount } from "./queries";
import WorkGrid from "./WorkGrid";

export const metadata: Metadata = { title: "게시판 · BINGO" };

// 게시판 (담당: 남길). 기능 명세: app/board/README.md
// DB 조회는 로그인 쿠키를 읽으므로 <Suspense> 안에서 한다 (cacheComponents 규칙).
export default function BoardPage() {
  return (
    <main>
      <header className="sticky top-0 z-10 flex items-center justify-between border-b border-zinc-200 bg-background/95 px-4 py-3 backdrop-blur dark:border-zinc-800">
        <h1 className="text-lg font-semibold">게시판</h1>
        <Link
          href="/board/new"
          className="rounded-lg bg-foreground px-4 py-2 text-sm font-semibold text-background"
        >
          글쓰기
        </Link>
      </header>

      {/* 아래로 당겨서 새로고침 + 다른 화면 · 탭에 갔다 오면 새 글 수 · 작품 불러오기 */}
      <PullToRefresh>
        <Suspense fallback={<BoardSkeleton />}>
          <Board />
        </Suspense>
      </PullToRefresh>
    </main>
  );
}

async function Board() {
  const [allWorks, bookmarks, myRatings] = await Promise.all([
    getWorksWithPostCount(),
    getMyBookmarks(),
    getMyRatings(),
  ]);

  // 글도 없고 감상한(평가한) 사람도 없는 작품은 피드에서 빼기
  const works = allWorks.filter((w) => w.post_count > 0 || w.rater_count > 0);

  if (works.length === 0) {
    return (
      <p className="px-4 py-16 text-center text-sm text-zinc-500">
        아직 작품이 없어요. 글쓰기에서 작품을 찾아 첫 감상을 남겨 보세요.
      </p>
    );
  }

  // 작품 검색 + 종류 필터 + 정렬 + 3열 표지 그리드 (글 목록은 홈과 겹쳐서 여기선 안 보여 준다)
  return <WorkGrid works={works} bookmarks={bookmarks} myRatings={myRatings} />;
}

function BoardSkeleton() {
  return (
    <div className="animate-pulse" aria-busy>
      <div className="px-4 pt-4">
        <div className="h-10 rounded-full bg-zinc-200 dark:bg-zinc-800" />
      </div>
      <div className="flex gap-2 px-4 pt-3 pb-4">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-7 w-14 rounded-full bg-zinc-200 dark:bg-zinc-800" />
        ))}
      </div>
      <div className="grid grid-cols-3 gap-x-3 gap-y-5 px-4">
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <div key={i}>
            <div className="aspect-[2/3] w-full rounded-md bg-zinc-200 dark:bg-zinc-800" />
            <div className="mt-1.5 h-3.5 w-3/4 rounded bg-zinc-200 dark:bg-zinc-800" />
          </div>
        ))}
      </div>
    </div>
  );
}
