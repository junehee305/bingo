"use client";
// "다른 사람 찾기" 버튼 (담당: 준희, 하연 수정): 누르면 다음 매칭 상대로 넘어간다 (app/match/actions.ts)
// children(날짜 · 제목)을 왼쪽에, 버튼을 오른쪽에 한 줄로 놓고,
// 실패 문구는 그 줄 아래에 화면 폭 전체로 보여 준다 (버튼 자리가 흔들리지 않게)
import { useState, useTransition, type ReactNode } from "react";
import { findNextMatch } from "./actions";

export default function NextMatchButton({ hasMatch, children }: { hasMatch: boolean; children?: ReactNode }) {
  const [pending, start] = useTransition();
  const [message, setMessage] = useState<string | null>(null);

  function handleClick() {
    setMessage(null);
    start(async () => {
      const result = await findNextMatch();
      if (!result.ok) setMessage(result.error);
    });
  }

  return (
    <>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">{children}</div>
        <button
          type="button"
          onClick={handleClick}
          disabled={pending}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-zinc-300 px-3.5 py-1.5 text-sm font-semibold disabled:opacity-50 dark:border-zinc-700"
        >
          <span aria-hidden className={pending ? "inline-block animate-spin" : ""}>↻</span>
          {pending ? "찾는 중" : hasMatch ? "다른 사람 찾기" : "매칭 찾기"}
        </button>
      </div>
      {message && (
        <p role="status" className="mt-2 rounded-lg bg-zinc-100 px-3 py-2 text-xs text-zinc-600 break-keep dark:bg-zinc-900 dark:text-zinc-400">
          {message}
        </p>
      )}
    </>
  );
}
