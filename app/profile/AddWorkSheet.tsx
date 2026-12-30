"use client";
// 내 프로필에서 본 작품 추가 (담당: 하연)
// "+ 추가" 버튼 → 화면 가운데 창: 작품 검색(WorkSearch) → 평가 고르기(선택) → user_works 저장
import { useEffect, useLayoutEffect, useState } from "react";
import { useRouter } from "next/navigation";
import WorkCover from "@/components/WorkCover";
import WorkSearch from "@/components/WorkSearch";
import { createClient } from "@/lib/supabase/client";
import type { Rating, Work } from "@/lib/types";
import RatingBadge from "./RatingBadge";

const RATINGS: Rating[] = [5, 3, 1];

type Props = {
  userId: string;
  searchType: "book" | "movie"; // 지금 탭에 맞춰 검색 (책 / 영화·드라마)
  label: string; // 탭 이름 (예: 책)
};

export default function AddWorkButton({ userId, searchType, label }: Props) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState<Work | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function close() {
    setOpen(false);
    setPicked(null);
    setError(null);
  }

  // 다른 화면에 갔다 돌아오면 창이 열린 채로 남지 않게 (Next.js가 화면 상태를 보관하기 때문)
  useLayoutEffect(
    () => () => {
      setOpen(false);
      setPicked(null);
      setSaving(false);
    },
    [],
  );

  // Esc로 닫기
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  async function save(rating: Rating | null) {
    if (!picked) return;
    setSaving(true);
    setError(null);
    // 이미 등록한 작품이면 평가만 바꾼다
    const { error } = await createClient()
      .from("user_works")
      .upsert({ user_id: userId, work_id: picked.id, rating }, { onConflict: "user_id,work_id" });
    setSaving(false);
    if (error) {
      console.error(error);
      setError("작품을 추가하지 못했어요. 다시 시도해 주세요");
      return;
    }
    close();
    router.refresh();
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="tap inline-flex items-center gap-1 rounded-full border border-zinc-300 px-3 py-1 text-xs text-zinc-600 dark:border-zinc-700 dark:text-zinc-300"
        aria-label={`${label} 추가하기`}
      >
        <span className="text-sm leading-none">+</span>
        {label} 추가
      </button>

      {open && (
        // 창 윗부분을 화면 위에서 15% 지점에 고정: 결과가 생기면 아래로만 늘어나서 검색창이 움직이지 않는다
        <div className="fixed inset-0 z-50 flex items-start justify-center px-4 pt-[15vh]" role="dialog" aria-modal aria-label={`${label} 추가하기`}>
          <button type="button" aria-label="닫기" onClick={close} className="cursor-default absolute inset-0 bg-black/40" />
          <div className="relative flex max-h-[75vh] w-full max-w-md flex-col rounded-2xl bg-background px-4 pt-4 pb-5 shadow-lg">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-semibold">{picked ? "어땠나요?" : `${label} 추가하기`}</h2>
              <button type="button" onClick={close} aria-label="닫기" className="tap rounded-full px-2 py-1 text-lg text-zinc-500">
                ✕
              </button>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto">
              {picked ? (
                <div className="flex flex-col gap-4">
                  <div className="flex items-center gap-3">
                    <WorkCover work={picked} size="sm" />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold">{picked.title}</p>
                      {picked.creator && <p className="truncate text-xs text-zinc-500">{picked.creator}</p>}
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {RATINGS.map((r) => (
                      <button
                        key={r}
                        type="button"
                        disabled={saving}
                        onClick={() => save(r)}
                        className="tap flex justify-center rounded-lg border border-zinc-200 py-3 disabled:opacity-40 dark:border-zinc-800"
                      >
                        <RatingBadge rating={r} />
                      </button>
                    ))}
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => setPicked(null)}
                      className="tap rounded-lg border border-zinc-300 px-4 py-2.5 text-sm dark:border-zinc-700"
                    >
                      다시 고르기
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => save(null)}
                      className="tap-fill flex-1 rounded-lg bg-foreground py-2.5 text-sm font-semibold text-background disabled:opacity-40"
                    >
                      {saving ? "추가하는 중…" : "평가 없이 추가"}
                    </button>
                  </div>
                  {error && <p className="text-sm text-red-600">{error}</p>}
                </div>
              ) : (
                <WorkSearch type={searchType} onSelect={setPicked} />
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
