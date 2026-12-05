"use client";
// 내 프로필의 평가 자리 (담당: 하연)
// - 평가 없음: 회색 "+" (표정 아이콘과 같은 14px) / 평가 있음: 표정 + 글자
// - 누르면 창에서 좋았다 / 그저 그랬다 / 별로였다를 고르고 → user_works.rating 저장 (변경도 같은 방법)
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
  const [error, setError] = useState<string | null>(null);

  // 다른 화면에 갔다 돌아오면 창이 열린 채로 남지 않게 (Next.js가 화면 상태를 보관하기 때문)
  useLayoutEffect(
    () => () => {
      setOpen(false);
      setSaving(false);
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

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setError(null);
          setOpen(true);
        }}
        aria-label={current ? `${work.title} 평가 바꾸기` : `${work.title} 평가하기`}
        className="flex h-4 items-center"
      >
        {current ? <RatingBadge rating={current} /> : <UnratedIcon />}
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-start justify-center px-4 pt-[15vh]" role="dialog" aria-modal aria-label="평가하기">
          <button type="button" aria-label="닫기" onClick={() => setOpen(false)} className="absolute inset-0 bg-black/40" />
          <div className="relative w-full max-w-md rounded-2xl bg-background px-4 pt-4 pb-5 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-semibold">어땠나요?</h2>
              <button type="button" onClick={() => setOpen(false)} aria-label="닫기" className="rounded-full px-2 py-1 text-lg text-zinc-500">
                ✕
              </button>
            </div>
            <div className="flex items-center gap-3">
              <WorkCover work={work} size="sm" />
              <div className="min-w-0">
                <p className="truncate text-sm font-medium">{work.title}</p>
                {work.creator && <p className="truncate text-xs text-zinc-500">{work.creator}</p>}
              </div>
            </div>
            <div className="mt-4 grid grid-cols-3 gap-2">
              {RATINGS.map((r) => (
                <button
                  key={r}
                  type="button"
                  disabled={saving}
                  onClick={() => rate(r)}
                  aria-pressed={current === r}
                  className={`flex justify-center rounded-lg border py-3 disabled:opacity-50 ${
                    current === r
                      ? "border-foreground bg-zinc-50 dark:bg-zinc-900"
                      : "border-zinc-200 dark:border-zinc-800"
                  }`}
                >
                  <RatingBadge rating={r} />
                </button>
              ))}
            </div>
            {saving && <p className="mt-3 text-center text-sm text-zinc-500">저장하는 중…</p>}
            {error && <p className="mt-3 text-center text-sm text-red-600">{error}</p>}
          </div>
        </div>
      )}
    </>
  );
}
