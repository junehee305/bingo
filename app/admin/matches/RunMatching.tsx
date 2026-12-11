"use client";
// 매칭 미리 보기 · 지금 돌리기 (담당: 준희). 서버 쪽: app/admin/matches/actions.ts
import { useState, useTransition } from "react";
import type { DailyResult } from "@/lib/match/daily";
import { previewMatching, runMatchingNow } from "./actions";
import { TYPE_LABEL } from "./labels";

export default function RunMatching() {
  const [pending, start] = useTransition();
  const [confirming, setConfirming] = useState(false);
  const [preview, setPreview] = useState<DailyResult | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  function handlePreview() {
    setMessage(null);
    start(async () => {
      const res = await previewMatching();
      setPreview(res.ok ? res.result : null);
      if (!res.ok) setMessage(res.error);
    });
  }

  function handleRun() {
    setMessage(null);
    start(async () => {
      const res = await runMatchingNow();
      setConfirming(false);
      setPreview(null);
      if (!res.ok) setMessage(res.error);
      else setMessage(res.result.count > 0 ? `새 매칭 ${res.result.count}개를 만들었어요.` : "새로 매칭할 사람이 없어요.");
    });
  }

  const button = "rounded-full border border-zinc-300 px-3.5 py-1.5 text-sm font-semibold disabled:opacity-50 dark:border-zinc-700";
  const primary = "rounded-full bg-foreground px-3.5 py-1.5 text-sm font-semibold text-background disabled:opacity-50";

  return (
    <section className="border-b border-zinc-200 px-4 py-4 dark:border-zinc-800">
      {confirming ? (
        <>
          <p className="text-sm">이번 회차에 아직 매칭이 없는 사람들을 짝지어 저장해요. 실제 유저에게 바로 보여요.</p>
          <div className="mt-3 flex gap-2">
            <button type="button" onClick={handleRun} disabled={pending} className={primary}>
              {pending ? "매칭 중…" : "돌리기"}
            </button>
            <button type="button" onClick={() => setConfirming(false)} disabled={pending} className={button}>
              취소
            </button>
          </div>
        </>
      ) : (
        <div className="flex gap-2">
          <button type="button" onClick={handlePreview} disabled={pending} className={button}>
            {pending ? "계산 중…" : "미리 보기"}
          </button>
          <button type="button" onClick={() => { setMessage(null); setConfirming(true); }} disabled={pending} className={button}>
            지금 매칭 돌리기
          </button>
        </div>
      )}
      <p className="mt-2 text-[11px] text-zinc-500">미리 보기는 매칭을 저장하지 않지만, 대화거리를 만드느라 Claude를 불러요.</p>
      {message && <p role="status" className="mt-2 text-sm">{message}</p>}

      {preview && (
        <div className="mt-4 rounded-xl bg-zinc-50 p-3 dark:bg-zinc-900">
          <p className="text-sm font-semibold">미리 보기 {preview.count}개 (저장 안 됨)</p>
          <p className="mt-0.5 text-xs text-zinc-500">
            최근 5일 접속 {preview.stats.activeUsers}명 · 그 외 {preview.stats.inactiveUsers}명 · 이미 매칭됨 {preview.stats.alreadyMatchedThisRound}명
          </p>
          {preview.count === 0 && <p className="mt-2 text-sm text-zinc-500">새로 매칭할 사람이 없어요.</p>}
          <ul className="mt-2 divide-y divide-zinc-200 dark:divide-zinc-800">
            {preview.matches.map((m, i) => (
              <li key={i} className="py-2.5 text-sm">
                <p className="font-semibold break-words">{m.a} ↔ {m.b}</p>
                <p className="mt-0.5 text-xs text-zinc-500">
                  {TYPE_LABEL[m.type]} · {m.score}점{m.work && ` · ${m.work}`}
                </p>
                <p className="mt-0.5 text-xs text-zinc-500">{m.reasons.join(" / ")}</p>
                <p className="mt-1">{m.summary}</p>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
