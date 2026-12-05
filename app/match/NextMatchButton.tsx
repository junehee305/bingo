"use client";
// "다른 사람 찾기" 버튼 (담당: 준희): 누르면 다음 매칭 상대로 넘어간다 (app/match/actions.ts)
import { useState, useTransition } from "react";
import { findNextMatch } from "./actions";

export default function NextMatchButton({ hasMatch }: { hasMatch: boolean }) {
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
    <div>
      <button
        type="button"
        onClick={handleClick}
        disabled={pending}
        className="inline-flex items-center gap-1.5 rounded-full border border-zinc-300 px-3.5 py-1.5 text-sm font-semibold disabled:opacity-50 dark:border-zinc-700"
      >
        <span aria-hidden className={pending ? "inline-block animate-spin" : ""}>↻</span>
        {pending ? "찾는 중" : hasMatch ? "다른 사람 찾기" : "매칭 찾기"}
      </button>
      {message && <p role="status" className="mt-2 text-xs text-zinc-500">{message}</p>}
    </div>
  );
}
