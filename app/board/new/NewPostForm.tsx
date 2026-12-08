"use client";
// 새 글 쓰기 폼 (담당: 남길)
// 등록: createPost(Server Action)로 평가는 user_works, 글은 posts에 저장 → /board/[새 postId]로 이동
// 작품 고르기: 내가 본 작품(평가한 작품) 바로 고르기 + 하연의 WorkSearch로 새 작품 검색
// 평가는 필수. 이미 평가한 작품이면 그 평가를 미리 선택해 둔다.
// 스포일러 포함 체크박스(선택): 켜면 posts.has_spoiler = true로 저장 (게시판에서 내용을 가려 보여 줄 때 쓴다)
import { useState, useTransition, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import WorkCover from "@/components/WorkCover";
import WorkSearch from "@/components/WorkSearch";
import RatingBadge from "@/app/profile/RatingBadge";
import { RATING_LABEL, WORK_TYPE_LABEL, type Rating, type Work } from "@/lib/types";
import { createPost } from "../actions";
import { POST_MAX as MAX } from "../limits";
import SpoilerCheckbox, { SPOILER_HINT } from "../SpoilerCheckbox";

const RATINGS: Rating[] = [5, 3, 1]; // 좋아요 / 그저 그래요 / 별로예요 (온보딩과 같은 순서)

export default function NewPostForm({ works, myRatings }: { works: Work[]; myRatings: Record<string, Rating> }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialWork = works.find((w) => w.id === searchParams.get("workId")) ?? null;

  const [work, setWork] = useState<Work | null>(initialWork);
  const [picking, setPicking] = useState(!initialWork);
  const [rating, setRating] = useState<Rating | null>(initialWork ? (myRatings[initialWork.id] ?? null) : null);
  const [content, setContent] = useState("");
  const [hasSpoiler, setHasSpoiler] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, startSubmit] = useTransition();
  // 성공 후 이동하는 동안에도 다시 못 누르게 잠가 둔다
  const [submitted, setSubmitted] = useState(false);
  const locked = submitting || submitted;

  const length = content.trim().length;
  const canSubmit = !!work && !!rating && length >= 1 && content.length <= MAX && !locked;
  const ratedWorks = works.filter((w) => w.id in myRatings);

  /** 작품 고르기: 이미 평가한 작품이면 그 평가를 미리 선택 */
  function pick(w: Work) {
    setWork(w);
    setRating(myRatings[w.id] ?? null);
    setPicking(false);
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    // 작품 검색창에서 Enter를 눌러도 글이 등록되지 않게, 작품 고르는 중에는 무시
    if (picking || !canSubmit || !work || !rating) return;
    setError(null);
    startSubmit(async () => {
      const result = await createPost(work.id, rating, content, hasSpoiler);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setSubmitted(true);
      // 글쓰기 화면을 방문 기록에서 새 글로 바꿔 넣는다 → 새 글에서 뒤로 가기를 누르면 글쓰기 전 화면(작품별 게시판 등)으로 간다
      router.replace(`/board/${result.data.id}`);
    });
  }

  return (
    <form onSubmit={handleSubmit}>
      {/* 위쪽 막대: 취소 · 제목 · 등록 */}
      <header className="sticky top-0 z-10 flex items-center justify-between border-b border-zinc-200 bg-background/95 px-2 py-2 backdrop-blur dark:border-zinc-800">
        <button type="button" onClick={() => router.back()} className="rounded-full px-3 py-1.5 text-sm text-zinc-600 dark:text-zinc-400">
          취소
        </button>
        <h1 className="text-base font-semibold">새 글 쓰기</h1>
        <button
          type="submit"
          disabled={!canSubmit}
          className="rounded-full bg-foreground px-4 py-1.5 text-sm font-semibold text-background disabled:opacity-30"
        >
          {locked ? "등록 중" : "등록"}
        </button>
      </header>

      {error && (
        <p role="alert" className="m-4 rounded-lg bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">
          {error}
        </p>
      )}

      {/* 1. 작품 고르기 */}
      <section className="border-b border-zinc-200 px-4 py-4 dark:border-zinc-800">
        <h2 className="text-sm font-semibold">어떤 작품에 대한 글인가요?</h2>

        {work && !picking ? (
          <div className="mt-3 flex items-center gap-3">
            <WorkCover work={work} size="sm" />
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold">{work.title}</p>
              <p className="truncate text-xs text-zinc-500">
                {WORK_TYPE_LABEL[work.type]}
                {work.creator && ` · ${work.creator}`}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setPicking(true)}
              disabled={locked}
              className="rounded-full border border-zinc-300 px-3 py-1.5 text-xs font-semibold dark:border-zinc-700"
            >
              바꾸기
            </button>
          </div>
        ) : (
          <div className="mt-3 space-y-4">
            {/* 내가 평가한 작품 바로 고르기 */}
            {ratedWorks.length > 0 && (
              <div>
                <p className="text-xs text-zinc-500">내가 감상한 작품</p>
                <ul className="mt-2 flex gap-3 overflow-x-auto pb-1">
                  {ratedWorks.map((w) => (
                    <li key={w.id} className="w-16 shrink-0">
                      <button type="button" onClick={() => pick(w)} className="block w-full text-left">
                        <WorkCover work={w} size="sm" />
                        <span className="mt-1 block truncate text-[11px] font-medium">{w.title}</span>
                        <RatingBadge rating={myRatings[w.id]} />
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* 새 작품 검색 (하연의 WorkSearch: 고르면 works에 저장하고 저장된 작품을 넘겨 준다) */}
            <WorkSearch onSelect={pick} />
          </div>
        )}
      </section>

      {/* 2. 평가 (필수) */}
      {work && !picking && (
        <section className="border-b border-zinc-200 px-4 py-4 dark:border-zinc-800">
          <h2 className="text-sm font-semibold">
            어떻게 보셨나요? <span className="font-normal text-rose-600">*</span>
          </h2>
          <div className="mt-3 flex gap-2" role="group" aria-label="작품 평가">
            {RATINGS.map((r) => (
              <button
                key={r}
                type="button"
                aria-pressed={rating === r}
                onClick={() => setRating(r)}
                disabled={locked}
                className={`flex-1 rounded-full py-2 text-sm ${
                  rating === r
                    ? "bg-foreground font-semibold text-background"
                    : "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300"
                }`}
              >
                {RATING_LABEL[r]}
              </button>
            ))}
          </div>
          {work.id in myRatings && (
            <p className="mt-2 text-[11px] text-zinc-400">전에 남긴 평가예요. 바꾸면 내 프로필 평가도 같이 바뀌어요.</p>
          )}
        </section>
      )}

      {/* 3. 감상 입력 */}
      <section className="px-4 py-4">
        <div className="flex items-center justify-between gap-3">
          <label htmlFor="content" className="text-sm font-semibold">
            감상
          </label>
          {/* 스포일러 포함 여부 (선택): 작품을 고르기 전에는 흐리게, 고르면 쓸 수 있다. 등록할 때 posts.has_spoiler로 저장 */}
          <SpoilerCheckbox checked={hasSpoiler} onChange={setHasSpoiler} disabled={locked || !work || picking} />
        </div>
        {work && !picking && hasSpoiler && <p className="mt-1 text-xs text-zinc-500">{SPOILER_HINT}</p>}
        <textarea
          id="content"
          value={content}
          onChange={(e) => setContent(e.target.value)}
          disabled={locked}
          rows={10}
          placeholder={work ? `${work.title}, 어떻게 보셨나요? 좋았던 점도, 아쉬웠던 점도 솔직하게 적어 주세요.` : "먼저 작품을 골라 주세요."}
          className="mt-2 w-full resize-none rounded-lg border border-zinc-300 bg-transparent p-3 text-[15px] leading-relaxed outline-none focus:border-foreground dark:border-zinc-700"
        />
        <p className={`mt-1 text-right text-xs tabular-nums ${content.length > MAX ? "text-red-600" : "text-zinc-500"}`}>
          {content.length.toLocaleString()} / {MAX.toLocaleString()}
        </p>
      </section>
    </form>
  );
}
