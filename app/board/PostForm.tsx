"use client";
// 새 글 쓰기 · 글 수정 폼 (담당: 남길). 두 화면이 같은 모양을 쓰도록 하나로 둔다.
// - 새 글 쓰기 (/board/new): editPost 없이. createPost로 평가는 user_works, 글은 posts에 저장 → /board/[새 postId]로 이동
//   작품 고르기: 내가 본 작품(평가한 작품) 바로 고르기 + 하연의 WorkSearch로 새 작품 검색
// - 글 수정 (/board/[postId]/edit): editPost를 넘긴다. 작품은 고정(바꾸기 없음), 평가 · 질문 · 감상 · 스포일러를 지금 값으로 채워 두고
//   하나라도 바뀌면 저장 가능. updatePost로 저장 → 원래 글로 돌아간다
// 평가는 필수. 이미 평가한 작품이면 그 평가를 미리 선택해 둔다.
// 질문 고르기(선택): 평가를 고르면 그 평가에 맞는 질문이 입력칸 위에 나온다 (QuestionPicker, 문구는 questions.ts) → posts.question
//   고른 뒤에도 다른 질문으로 바꾸거나 뗄 수 있다 (새 글 쓰기 · 글 수정 같음). 평가를 바꾸면 고른 질문은 떼어진다
// 스포일러 포함 체크박스(선택): 체크하면 posts.has_spoiler = true로 저장 (게시판에서 내용을 가려 보여 줄 때 쓴다)
import { useEffect, useRef, useState, useTransition, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import WorkCover from "@/components/WorkCover";
import WorkSearch from "@/components/WorkSearch";
import RatingBadge from "@/app/profile/RatingBadge";
import { RATING_LABEL, WORK_TYPE_LABEL, type Rating, type Work } from "@/lib/types";
import { createPost, updatePost } from "./actions";
import { POST_MAX as MAX } from "./limits";
import QuestionPicker from "./QuestionPicker";
import { contentPlaceholder, WRITE_QUESTIONS } from "./questions";
import SpoilerCheckbox, { SPOILER_HINT } from "./SpoilerCheckbox";

const RATINGS: Rating[] = [5, 3, 1]; // 좋아요 / 그저 그래요 / 별로예요 (온보딩과 같은 순서)

/** 글 수정일 때 넘기는 지금 글 */
export type EditPost = {
  id: string;
  work: Work | null; // DB는 작품 없는 글도 허용하므로 null일 수 있다
  content: string;
  has_spoiler: boolean;
  question: string | null;
};

type Props = {
  works?: Work[]; // 새 글 쓰기: ?workId 미리 선택 · 내가 본 작품 표시용
  myRatings: Record<string, Rating>;
  editPost?: EditPost; // 있으면 글 수정 화면
};

/** 이 버전의 Next.js는 화면을 떠나도 지우지 않고 숨겨 두었다가 다시 보여 준다 (Activity).
 *  그래서 저장 후 다시 들어오면 "저장 중"으로 잠긴 화면이 그대로 남아 있었다.
 *  bfcacheId를 key로 주면: 링크로 새로 들어올 때마다 폼을 처음 상태로 다시 만들고,
 *  브라우저 뒤로/앞으로 가기일 때만 쓰던 내용을 그대로 보여 준다. */
export default function PostForm(props: Props) {
  const { bfcacheId } = useRouter();
  return <PostFormInner key={bfcacheId} {...props} />;
}

function PostFormInner({ works = [], myRatings, editPost }: Props) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const isEdit = !!editPost;
  const initialWork = isEdit ? editPost.work : (works.find((w) => w.id === searchParams.get("workId")) ?? null);
  const initialRating = initialWork ? (myRatings[initialWork.id] ?? null) : null;
  const initialContent = editPost?.content ?? "";
  const initialSpoiler = editPost?.has_spoiler ?? false;

  const initialQuestion = editPost?.question ?? null;

  const [work, setWork] = useState<Work | null>(initialWork);
  const [picking, setPicking] = useState(!isEdit && !initialWork);
  const [rating, setRating] = useState<Rating | null>(initialRating);
  const [content, setContent] = useState(initialContent);
  const [hasSpoiler, setHasSpoiler] = useState(initialSpoiler);
  const [question, setQuestion] = useState<string | null>(initialQuestion);
  const contentRef = useRef<HTMLTextAreaElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, startSubmit] = useTransition();
  // 성공 후 이동하는 동안에도 다시 못 누르게 잠가 둔다
  const [submitted, setSubmitted] = useState(false);
  const locked = submitting || submitted;
  // 화면을 떠나 숨겨질 때 잠금을 푼다 → 저장 후 브라우저 "앞으로 가기"로 돌아와도 굳어 있지 않다
  useEffect(() => () => setSubmitted(false), []);

  const length = content.trim().length;
  // 작품이 있는 글이면 평가 필수 (수정 화면에서 작품 없는 옛 글은 평가 없이 저장)
  const ratingOk = isEdit && !work ? true : !!work && !!rating;
  const changed =
    !isEdit ||
    content.trim() !== initialContent.trim() ||
    rating !== initialRating ||
    hasSpoiler !== initialSpoiler ||
    question !== initialQuestion;
  const canSubmit = ratingOk && length >= 1 && content.length <= MAX && changed && !locked;
  const ratedWorks = works.filter((w) => w.id in myRatings);
  // 새 글 쓰기에서 아직 작품을 안 골랐거나 다시 고르는 중 (스포일러 체크박스를 흐리게)
  const noWorkYet = !isEdit && (!work || picking);

  /** 작품 고르기 (새 글 쓰기만): 이미 평가한 작품이면 그 평가를 미리 선택 */
  function pick(w: Work) {
    setWork(w);
    setPicking(false);
    changeRating(myRatings[w.id] ?? null);
  }

  /** 평가 바꾸기. 질문은 평가마다 달라서 평가가 바뀌면 고른 질문을 뗀다.
   *  글 수정에서 원래 평가로 되돌리면 원래 질문도 돌아온다 (평가를 잘못 눌러도 질문을 잃지 않게) */
  function changeRating(next: Rating | null) {
    if (next !== rating) setQuestion(next === initialRating ? initialQuestion : null);
    setRating(next);
  }

  /** 질문을 고르면 바로 쓸 수 있게 입력칸으로 커서를 옮긴다 (쓰던 내용은 그대로) */
  function changeQuestion(next: string | null) {
    setQuestion(next);
    if (next) contentRef.current?.focus();
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    // 작품 검색창에서 Enter를 눌러도 글이 등록되지 않게, 작품 고르는 중에는 무시
    if (picking || !canSubmit) return;
    setError(null);
    startSubmit(async () => {
      if (editPost) {
        // 평가는 바뀌었을 때만 보낸다 (안 보내면 user_works는 그대로)
        const newRating = work && rating && rating !== initialRating ? { workId: work.id, rating } : undefined;
        // 질문도 바뀌었을 때만 (null이면 떼기)
        const newQuestion = question !== initialQuestion ? question : undefined;
        const result = await updatePost(editPost.id, content, hasSpoiler, newRating, newQuestion);
        if (!result.ok) {
          setError(result.error);
          return;
        }
        setSubmitted(true);
        // 원래 글로 돌아간다 (수정 화면은 방문 기록에서 앞쪽으로 빠져서, 글에서 뒤로 가기를 눌러도 수정 화면이 다시 뜨지 않는다)
        router.back();
        return;
      }

      if (!work || !rating) return;
      const result = await createPost(work.id, rating, content, hasSpoiler, question);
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
      {/* 위쪽 막대: 취소(글 수정은 ←) · 제목 · 등록(저장) */}
      <header className="sticky top-0 z-10 box-content flex h-14 items-center justify-between border-b border-zinc-200 bg-background/95 px-2 backdrop-blur dark:border-zinc-800">
        {isEdit ? (
          <button type="button" onClick={() => router.back()} aria-label="뒤로 가기" className="tap rounded-full px-3 py-1.5 text-lg">
            ←
          </button>
        ) : (
          <button type="button" onClick={() => router.back()} className="tap rounded-full px-3 py-1.5 text-sm text-zinc-600 dark:text-zinc-400">
            취소
          </button>
        )}
        <h1 className="text-lg font-bold">{isEdit ? "글 수정" : "새 글 쓰기"}</h1>
        <button
          type="submit"
          disabled={!canSubmit}
          className="tap-fill h-9 rounded-lg bg-foreground px-4 text-sm font-semibold text-background disabled:opacity-40"
        >
          {isEdit ? (locked ? "저장 중" : "저장") : locked ? "등록 중" : "등록"}
        </button>
      </header>

      {error && (
        <p role="alert" className="m-4 rounded-lg bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">
          {error}
        </p>
      )}

      {/* 1. 작품 (새 글 쓰기: 고르기 / 글 수정: 고정, 작품 없는 글이면 칸 없음) */}
      {(!isEdit || work) && (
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
              {!isEdit && (
                <button
                  type="button"
                  onClick={() => setPicking(true)}
                  disabled={locked}
                  className="tap relative flex h-7 items-center rounded-full border border-zinc-300 px-3 text-xs font-semibold before:absolute before:inset-x-0 before:-inset-y-[9px] dark:border-zinc-700"
                >
                  바꾸기
                </button>
              )}
            </div>
          ) : (
            <div className="mt-3 space-y-4">
              {/* 내가 평가한 작품 바로 고르기 */}
              {ratedWorks.length > 0 && (
                <div>
                  <p className="text-xs text-zinc-500">내가 감상한 작품</p>
                  <ul className="mt-2 flex gap-3 overflow-x-auto pb-1">
                    {ratedWorks.map((w) => (
                      <li key={w.id} className="w-20 shrink-0">
                        <button type="button" onClick={() => pick(w)} className="tap-dim block w-full text-left">
                          <WorkCover work={w} size="md" />
                          <span className="mt-2 block truncate text-xs font-semibold">{w.title}</span>
                          <span className="mt-1 flex"><RatingBadge rating={myRatings[w.id]} /></span>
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
      )}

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
                onClick={() => changeRating(r)}
                disabled={locked}
                className={`tap flex-1 rounded-full py-2 text-sm ${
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
            <p className="mt-2 text-xs text-zinc-400">전에 남긴 평가예요. 바꾸면 내 프로필 평가도 같이 바뀌어요.</p>
          )}
        </section>
      )}

      {/* 3. 감상 입력 */}
      <section className="px-4 py-4">
        <div className="flex items-center justify-between gap-3">
          <label htmlFor="content" className="text-sm font-semibold">
            감상
          </label>
          {/* 스포일러 포함 여부 (선택): 새 글 쓰기는 작품을 고르기 전에는 흐리게, 고르면 쓸 수 있다. posts.has_spoiler로 저장 */}
          <SpoilerCheckbox checked={hasSpoiler} onChange={setHasSpoiler} disabled={locked || noWorkYet} />
        </div>
        {hasSpoiler && !noWorkYet && <p className="mt-1 text-xs text-zinc-500">{SPOILER_HINT}</p>}
        {/* 질문 (선택): 작품과 평가를 고른 뒤에 보인다 */}
        {!noWorkYet && (rating || question) && (
          <QuestionPicker
            questions={rating ? WRITE_QUESTIONS[rating] : []}
            value={question}
            onChange={changeQuestion}
            disabled={locked}
          />
        )}
        <textarea
          ref={contentRef}
          id="content"
          value={content}
          onChange={(e) => setContent(e.target.value)}
          disabled={locked}
          rows={10}
          placeholder={noWorkYet ? "먼저 작품을 골라 주세요." : contentPlaceholder(work?.title ?? null, rating, question)}
          className="mt-2 block w-full resize-none rounded-lg border border-input bg-transparent px-4 py-3 text-base leading-relaxed outline-none focus:border-foreground"
        />
        <p className={`mt-1 text-right text-xs tabular-nums ${content.length > MAX ? "text-red-600" : "text-zinc-500"}`}>
          {content.length.toLocaleString()} / {MAX.toLocaleString()}
        </p>
      </section>
    </form>
  );
}
