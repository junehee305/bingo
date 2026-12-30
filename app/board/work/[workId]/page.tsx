import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import BackHeader from "@/components/BackHeader";
import PostCard from "@/components/PostCard";
import WorkCover from "@/components/WorkCover";
import { RATING_LABEL, WORK_TYPE_LABEL, type Rating } from "@/lib/types";
import PullToRefresh from "../../PullToRefresh";
import { getPostsByWork, getRaters, getWork } from "../../queries";
import RaterStrip from "./RaterStrip";

// 작품별 게시판 (담당: 남길). 기능 명세: app/board/README.md
// 주소의 workId와 DB 조회(로그인 쿠키)는 요청 때 정해지므로 <Suspense> 안에서 읽는다 (cacheComponents 규칙)
export default function WorkBoardPage({ params }: PageProps<"/board/work/[workId]">) {
  return (
    <main>
      <BackHeader title="작품 게시판" />
      {/* 아래로 당겨서 새로고침 + 다른 화면 · 탭에 갔다 오면 새 글 불러오기 */}
      <PullToRefresh>
        <Suspense fallback={<WorkSkeleton />}>
          <WorkBoard params={params} />
        </Suspense>
      </PullToRefresh>
    </main>
  );
}

async function WorkBoard({ params }: { params: PageProps<"/board/work/[workId]">["params"] }) {
  const { workId } = await params;
  const work = await getWork(workId);
  if (!work) notFound();

  const [posts, raters] = await Promise.all([getPostsByWork(workId), getRaters(workId)]);
  // 평가 분포 (좋아요 / 그저 그래요 / 별로예요 사람 수)
  const ratings: Record<Rating, number> = { 5: 0, 3: 0, 1: 0 };
  for (const r of raters) ratings[r.rating] += 1;
  const ratedCount = raters.length;

  return (
    <>
      {/* 작품 정보 */}
      <section className="flex gap-4 px-4 pt-4 pb-4">
        <WorkCover work={work} size="lg" />
        <div className="flex min-w-0 flex-1 flex-col">
          <p className="text-xs text-zinc-500">{WORK_TYPE_LABEL[work.type]}</p>
          <h2 className="mt-1 text-xl font-semibold leading-snug break-keep">{work.title}</h2>
          {work.creator && <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">{work.creator}</p>}

          {/* 평가 분포: 같은 작품, 다른 관점 */}
          {ratedCount > 0 && (
            <dl className="mt-auto space-y-1 pt-3 text-xs">
              {([5, 3, 1] as Rating[]).map((r) => (
                <div key={r} className="flex items-center gap-2">
                  <dt className="w-16 shrink-0 text-zinc-500">{RATING_LABEL[r]}</dt>
                  <dd className="flex flex-1 items-center gap-2">
                    <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
                      <span
                        className="block h-full rounded-full bg-foreground"
                        style={{ width: `${(ratings[r] / ratedCount) * 100}%` }}
                      />
                    </span>
                    <span className="w-6 text-right tabular-nums">{ratings[r]}명</span>
                  </dd>
                </div>
              ))}
            </dl>
          )}
        </div>
      </section>

      <div className="px-4 pb-4">
        <Link
          href={`/board/new?workId=${work.id}`}
          className="tap-fill flex h-12 w-full items-center justify-center rounded-lg bg-foreground text-sm font-semibold text-background"
        >
          이 작품에 글쓰기
        </Link>
      </div>

      {/* 감상한 사람: 사진 · 닉네임 · 평가 표정, 옆으로 넘겨 보기 */}
      <RaterStrip raters={raters} />

      {/* 이 작품의 글 */}
      <section className="border-t-8 border-zinc-100 dark:border-zinc-900" aria-label="이 작품의 글">
        <h3 className="px-4 pt-4 pb-1 text-sm font-semibold">
          게시글 <span className="text-zinc-500">{posts.length}</span>
        </h3>
        {posts.length > 0 ? (
          posts.map((post) => <PostCard key={post.id} post={post} />)
        ) : (
          <p className="px-4 py-8 text-center text-sm text-zinc-500">
            아직 게시글이 없어요.
            <br />첫 감상을 남겨 보세요!
          </p>
        )}
      </section>
    </>
  );
}

function WorkSkeleton() {
  return (
    <div className="flex animate-pulse gap-4 px-4 pt-4" aria-busy>
      <div className="aspect-[2/3] w-32 rounded-md bg-zinc-200 dark:bg-zinc-800" />
      <div className="flex-1 space-y-2 pt-2">
        <div className="h-5 w-3/4 rounded bg-zinc-200 dark:bg-zinc-800" />
        <div className="h-4 w-1/2 rounded bg-zinc-200 dark:bg-zinc-800" />
      </div>
    </div>
  );
}
