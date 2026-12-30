"use client";
// 내 프로필의 평가 자리 (담당: 하연)
// - 평가 없음: 회색 "+" (표정 아이콘과 같은 14px) / 평가 있음: 표정 + 글자
// - 보이는 높이는 16px이지만 누르는 영역은 40px: 바로 위 작품 제목까지 포함, 아래는 + 버튼과 4px 띄움 (before:)
// - 누르면 창에서 좋아요 / 그저 그래요 / 별로예요를 고르고 → user_works.rating 저장 (변경도 같은 방법)
// - 창 아래 "감상한 작품에서 삭제" → 한 번 더 확인 → user_works에서 지움 (작성한 게시글은 남는다)
import { useEffect, useLayoutEffect, useState } from "react";
import { useRouter } from "next/navigation";
import WorkCover from "@/components/WorkCover";
import { createClient } from "@/lib/supabase/client";
import type { Rating, Work } from "@/lib/types";
import RatingBadge, { UnratedIcon } from "./RatingBadge";

const RATINGS: Rating[] = [5, 3, 1];

type Props = { userId: string; work: Work; rating: Rating | null };

export default function RateWorkButton({ userId, work, rating: current }: Props) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // 다른 화면에 갔다 돌아오면 창이 열린 채로 남지 않게 (Next.js가 화면 상태를 보관하기 때문)
  useLayoutEffect(
    () => () => {
      setOpen(false);
      setSaving(false);
      setConfirmDelete(false);
    },
    [],
  );

  // Esc로 닫기
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  async function rate(rating: Rating) {
    if (rating === current) {
      setOpen(false);
      return;
    }
    setSaving(true);
    setError(null);
    const { error } = await createClient()
      .from("user_works")
      .update({ rating })
      .eq("user_id", userId)
      .eq("work_id", work.id);
    setSaving(false);
    if (error) {
      console.error(error);
      setError("평가를 저장하지 못했어요. 다시 시도해 주세요");
      return;
    }
    setOpen(false);
    router.refresh();
  }

  async function remove() {
    setSaving(true);
    setError(null);
    const { error } = await createClient().from("user_works").delete().eq("user_id", userId).eq("work_id", work.id);
    setSaving(false);
    if (error) {
      console.error(error);
      setError("삭제하지 못했어요. 다시 시도해 주세요");
      return;
    }
    setOpen(false);
    setConfirmDelete(false);
    router.refresh();
  }

  function close() {
    if (saving) return;
    setOpen(false);
    setConfirmDelete(false);
  }

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setError(null);
          setConfirmDelete(false);
          setOpen(true);
        }}
        aria-label={current ? `${work.title} 평가 바꾸기` : `${work.title} 평가하기`}
        className="tap-dim relative flex h-4 w-full items-center before:absolute before:inset-x-0 before:-top-5 before:-bottom-1"
      >
        {current ? <RatingBadge rating={current} /> : <UnratedIcon />}
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-start justify-center px-4 pt-[15vh] whitespace-normal" role="dialog" aria-modal aria-label="평가하기">
          <button type="button" aria-label="닫기" onClick={close} className="cursor-default absolute inset-0 bg-black/40" />
          <div className="relative w-full max-w-md rounded-2xl bg-background p-4 shadow-lg">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-semibold">{confirmDelete ? "감상한 작품에서 삭제할까요?" : "어땠나요?"}</h2>
              <button type="button" onClick={close} aria-label="닫기" className="tap -my-1 -mr-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-lg text-zinc-500">
                ✕
              </button>
            </div>
            <div className="flex items-center gap-3">
              <WorkCover work={work} size="sm" />
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">{work.title}</p>
                {work.creator && <p className="truncate text-xs text-zinc-500">{work.creator}</p>}
              </div>
            </div>
            {confirmDelete ? (
              <>
                <p className="mt-4 text-sm text-zinc-500 break-keep">평가도 함께 지워져요. 이 작품에 작성한 게시글은 그대로 남아요.</p>
                <div className="mt-4 flex gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    disabled={saving}
                    className="tap flex-1 rounded-lg h-12 border border-zinc-300 text-sm font-semibold dark:border-zinc-700"
                  >
                    취소
                  </button>
                  <button
                    type="button"
                    onClick={remove}
                    disabled={saving}
                    className="tap-fill flex-1 rounded-lg h-12 bg-destructive-fill text-sm font-semibold text-destructive-foreground disabled:opacity-40"
                  >
                    {saving ? "삭제하는 중…" : "삭제"}
                  </button>
                </div>
              </>
            ) : (
            <div className="mt-4 grid grid-cols-3 gap-2">
              {RATINGS.map((r) => (
                <button
                  key={r}
                  type="button"
                  disabled={saving}
                  onClick={() => rate(r)}
                  aria-pressed={current === r}
                  className={`tap flex h-12 items-center justify-center rounded-lg border disabled:opacity-40 ${
                    current === r
                      ? "border-foreground bg-zinc-50 dark:bg-zinc-900"
                      : "border-zinc-200 dark:border-zinc-800"
                  }`}
                >
                  <RatingBadge rating={r} />
                </button>
              ))}
            </div>
            )}
            {saving && !confirmDelete && <p className="mt-3 text-center text-sm text-zinc-500">저장하는 중…</p>}
            {error && <p className="mt-3 text-center text-sm text-red-600">{error}</p>}
            {!confirmDelete && (
              <div className="mt-4 flex justify-center">
                <button
                  type="button"
                  onClick={() => {
                    setError(null);
                    setConfirmDelete(true);
                  }}
                  disabled={saving}
                  className="tap-text text-xs text-zinc-500 underline underline-offset-2 disabled:opacity-40"
                >
                  감상한 작품에서 삭제
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
