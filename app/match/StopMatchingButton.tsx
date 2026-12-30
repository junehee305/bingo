"use client";
// 매칭 중지 버튼 (담당: 준희, 12/28). 오늘의 매칭 화면 맨 아래 작은 글씨 → 확인 창 → 중지
// 중지하면 다음 오후 6시 매칭부터 빠지고 매칭 소개 화면으로 바뀐다. 이미 받은 매칭 · 채팅방은 그대로.
import { useState, useTransition } from "react";
import { sendEvent } from "@/lib/events";
import { stopMatching } from "./actions";

export default function StopMatchingButton() {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function confirm() {
    setError(null);
    startTransition(async () => {
      const result = await stopMatching();
      if (!result.ok) setError(result.error ?? "매칭을 중지하지 못했어요.");
      else {
        void sendEvent("match_stopped", {});
        setOpen(false);
      }
    });
  }

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="tap-text text-xs text-zinc-400 underline">
        매칭 중지
      </button>

      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="stop-matching-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-6"
          onClick={() => !pending && setOpen(false)}
        >
          <div
            className="w-full max-w-xs rounded-2xl bg-background p-6 text-center"
            onClick={(e) => e.stopPropagation()}
          >
            <p id="stop-matching-title" className="font-semibold">
              매칭을 중지할까요?
            </p>
            <p className="mt-2 text-sm leading-relaxed break-keep text-zinc-600 dark:text-zinc-400">
              다음 오후 6시부터 새 매칭이 오지 않아요.
              <br />
              지금까지의 채팅방은 그대로 남아요.
            </p>
            {error && <p className="mt-2 text-xs text-red-600">{error}</p>}
            <div className="mt-5 flex gap-2">
              <button
                type="button"
                onClick={() => setOpen(false)}
                disabled={pending}
                className="tap flex-1 rounded-lg border border-zinc-300 py-2.5 text-sm font-semibold disabled:opacity-40 dark:border-zinc-700"
              >
                취소
              </button>
              <button
                type="button"
                onClick={confirm}
                disabled={pending}
                className="tap-fill flex-1 rounded-lg bg-foreground py-2.5 text-sm font-semibold text-background disabled:opacity-40"
              >
                {pending ? "중지하는 중…" : "중지하기"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
