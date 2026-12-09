"use client";
// 테스트용 매칭 도구 (담당: 준희). 로컬 개발 서버에서만 보인다 (app/match/page.tsx).
// - 다음 날 오후 6시로 넘기기: 지난 매칭을 어제로 옮기고 하루 1번 전체 매칭을 바로 돌린다
// - 전체 매칭 기록 삭제: 한 번 더 확인한 뒤, 모든 사람의 AI 매칭과 그 채팅을 지운다
// 서버 쪽: app/match/actions.ts
import { useState, useTransition } from "react";
import { devClearAllMatches, devNextDay } from "./actions";

export default function DevMatchTools() {
  const [pending, start] = useTransition();
  const [confirming, setConfirming] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  function run(action: typeof devNextDay) {
    setMessage(null);
    start(async () => {
      const result = await action();
      setConfirming(false);
      setMessage(result.ok ? result.message : result.error);
    });
  }

  return (
    <div className="mx-4 mb-4 rounded-xl border border-dashed border-amber-300 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200">
      <p className="font-semibold">테스트용 (로컬에서만 보여요)</p>
      <p className="mt-1 text-amber-800/80 dark:text-amber-200/70">배포 사이트와 같은 DB라서 모든 사람의 매칭이 같이 바뀌어요.</p>

      {confirming ? (
        <div className="mt-2">
          <p>모든 사람의 AI 매칭과 그 채팅방 · 메시지를 지워요. 되돌릴 수 없어요. (프로필에서 연 대화는 남아요)</p>
          <div className="mt-2 flex gap-2">
            <button type="button" onClick={() => run(devClearAllMatches)} disabled={pending} className="rounded-full bg-rose-600 px-3 py-1 font-semibold text-white disabled:opacity-50">
              {pending ? "지우는 중" : "지우기"}
            </button>
            <button type="button" onClick={() => setConfirming(false)} disabled={pending} className="rounded-full border border-amber-400 px-3 py-1 font-semibold">
              취소
            </button>
          </div>
        </div>
      ) : (
        <div className="mt-2 flex flex-wrap gap-2">
          <button type="button" onClick={() => run(devNextDay)} disabled={pending} className="rounded-full bg-amber-500 px-3 py-1 font-semibold text-white disabled:opacity-50">
            {pending ? "매칭 중…" : "다음 날 오후 6시로 넘기기"}
          </button>
          <button type="button" onClick={() => { setMessage(null); setConfirming(true); }} disabled={pending} className="rounded-full border border-amber-400 px-3 py-1 font-semibold disabled:opacity-50">
            전체 매칭 기록 삭제
          </button>
        </div>
      )}
      {message && <p role="status" className="mt-2">{message}</p>}
    </div>
  );
}
