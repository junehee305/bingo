import type { Metadata } from "next";
import Link from "next/link";
import WorkCover from "@/components/WorkCover";
import { getDummyFeed, getDummyWorksWithPostCount } from "@/lib/dummy";
import BoardFeed from "./BoardFeed";

export const metadata: Metadata = { title: "게시판 · BINGO" };

// 게시판 (담당: 남길). 기능 명세: app/board/README.md
// 지금은 lib/dummy.ts 더미 데이터. DB 연결 시 getDummy… 함수를 Supabase 조회로 바꾸고 <Suspense>로 감싼다.
export default function BoardPage() {
  const works = getDummyWorksWithPostCount();
  const posts = getDummyFeed();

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

      {/* 작품별 게시판 바로가기 */}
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

      {/* 전체 글 (전체 / 책 / 영화·드라마 필터) */}
      <BoardFeed posts={posts} />
    </main>
  );
}
