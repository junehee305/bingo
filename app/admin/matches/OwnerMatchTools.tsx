"use client";
// 테스트용 매칭 도구 (담당: 준희). 관리자 매칭 화면에서 준희 계정에만 보인다 (app/admin/matches/page.tsx).
// - 다음 날 오후 6시로 넘기기: 지난 매칭을 어제로 옮기고 하루 1번 전체 매칭을 바로 돌린다
// - 전체 매칭 기록 삭제: 한 번 더 확인한 뒤, 모든 사람의 AI 매칭과 그 채팅을 지운다
// 서버 쪽: app/admin/matches/ownerActions.ts
import { useState, useTransition } from "react";
import { ownerClearAllMatches, ownerNextDay } from "./ownerActions";

export default function OwnerMatchTools() {
  const [pending, start] = useTransition();
  const [confirming, setConfirming] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  function run(action: typeof ownerNextDay) {
    setMessage(null);
    start(async () => {
      const result = await action();
      setConfirming(false);
      setMessage(result.ok ? result.message : result.error);
    });
  }

  return (
    <div className="mx-4 mt-3 rounded-xl border border-dashed border-rose-300 bg-rose-50 p-3 text-xs text-rose-900 dark:border-rose-800 dark:bg-rose-950 dark:text-rose-200">
      <p className="font-semibold">준희 계정에만 보여요</p>

      <div className="mt-3 space-y-3">
        <div>
          <button type="button" onClick={() => run(ownerNextDay)} disabled={pending} className="tap-fill rounded-full bg-rose-500 px-3 py-1 font-semibold text-white disabled:opacity-50">
            {pending && !confirming ? "매칭 중…" : "다음 날 오후 6시로 넘기기"}
          </button>
          <p className="mt-1 text-rose-800/80 break-keep dark:text-rose-200/70">
            기존 매칭 기록은 놔둔 채 전체 새 매칭이 이뤄져요. 새로 매칭된 사람에게 알림 메일이 가요.
          </p>
        </div>
        <div>
          <button type="button" onClick={() => { setMessage(null); setConfirming(true); }} disabled={pending} className="tap rounded-full border border-rose-400 px-3 py-1 font-semibold disabled:opacity-50">
            전체 매칭 기록 삭제
          </button>
        </div>
      </div>
      {message && <p role="status" className="mt-2">{message}</p>}

      {/* 삭제 확인 팝업: 화면 전체를 덮어서 확인을 받은 뒤에만 지운다 */}
      {confirming && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-6" role="dialog" aria-modal="true" aria-labelledby="clear-title">
          <div className="w-full max-w-sm rounded-2xl bg-background p-5 text-sm text-foreground shadow-xl">
            <p id="clear-title" className="text-base font-bold">전체 매칭 기록을 지울까요?</p>
            <p className="mt-2 leading-relaxed break-keep text-zinc-600 dark:text-zinc-400">
              모든 사람의 AI 매칭과 그 채팅방 · 메시지를 지워요. 되돌릴 수 없어요. (프로필에서 연 대화는 남아요)
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" onClick={() => setConfirming(false)} disabled={pending} className="tap rounded-full border border-zinc-300 px-4 py-1.5 font-semibold disabled:opacity-50 dark:border-zinc-700">
                취소
              </button>
              <button type="button" onClick={() => run(ownerClearAllMatches)} disabled={pending} className="tap-fill rounded-full bg-rose-600 px-4 py-1.5 font-semibold text-white disabled:opacity-50">
                {pending ? "지우는 중…" : "지우기"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
