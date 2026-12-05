"use client";
// 테스트용 "내 매칭 초기화" 버튼 (담당: 준희). 로컬 개발 서버에서만 보인다 (app/match/page.tsx).
// 한 번 더 확인한 뒤, 내 AI 매칭과 그 채팅을 지운다 (app/match/actions.ts resetMyMatches)
import { useState, useTransition } from "react";
import { resetMyMatches } from "./actions";

export default function ResetMatchesButton() {
  const [pending, start] = useTransition();
  const [confirming, setConfirming] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  function handleReset() {
    start(async () => {
      const result = await resetMyMatches();
      setConfirming(false);
      setMessage(result.ok ? `매칭 ${result.deleted}개를 지웠어요.` : result.error);
    });
  }

  return (
    <div className="mx-4 mb-4 rounded-xl border border-dashed border-amber-300 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200">
      <p className="font-semibold">테스트용 (로컬에서만 보여요)</p>
      {confirming ? (
        <div className="mt-2">
          <p>내 AI 매칭과 그 채팅방 · 메시지를 모두 지워요. 상대 계정에서도 사라지고 되돌릴 수 없어요.</p>
          <div className="mt-2 flex gap-2">
            <button type="button" onClick={handleReset} disabled={pending} className="rounded-full bg-rose-600 px-3 py-1 font-semibold text-white disabled:opacity-50">
              {pending ? "지우는 중" : "지우기"}
            </button>
            <button type="button" onClick={() => setConfirming(false)} disabled={pending} className="rounded-full border border-amber-400 px-3 py-1 font-semibold">
              취소
            </button>
          </div>
        </div>
      ) : (
        <button type="button" onClick={() => { setMessage(null); setConfirming(true); }} className="mt-2 rounded-full border border-amber-400 px-3 py-1 font-semibold">
          내 매칭 초기화
        </button>
      )}
      {message && <p role="status" className="mt-2">{message}</p>}
    </div>
  );
}
