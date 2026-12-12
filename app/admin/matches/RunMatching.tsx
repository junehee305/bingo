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
      if (!res.ok) return setMessage(res.error);
      if (res.result.count === 0) return setMessage("새로 매칭할 사람이 없어요.");
      const made = `새 매칭 ${res.result.count}개를 만들었어요.`;
      if (res.mailError) return setMessage(`${made} ${res.mailError}`);
      const m = res.mail;
      setMessage(
        m
          ? `${made} 알림 메일 ${m.sent}통 보냄${m.skipped ? ` · 테스트 계정 ${m.skipped}명 건너뜀` : ""}${m.failed ? ` · 실패 ${m.failed}명` : ""}`
          : made,
      );
    });
  }

  const button = "rounded-full border border-zinc-300 px-3.5 py-1.5 text-sm font-semibold disabled:opacity-50 dark:border-zinc-700";
  const primary = "rounded-full bg-foreground px-3.5 py-1.5 text-sm font-semibold text-background disabled:opacity-50";

  return (
    <section className="border-b border-zinc-200 px-4 py-4 dark:border-zinc-800">
      {confirming ? (
        <>
          <p className="text-sm">
            이번 회차에 아직 매칭이 없는 사람들을 짝지어 저장해요. 실제 유저의 매칭 탭에 바로 보이고, 새로 매칭된 사람에게 알림 메일이 가요.
          </p>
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
        <div className="grid grid-cols-2 gap-3">
          <div>
            <button type="button" onClick={handlePreview} disabled={pending} className={`${button} w-full`}>
              {pending ? "계산 중…" : "매칭 미리 보기"}
            </button>
            <p className="mt-1.5 text-[11px] leading-relaxed text-zinc-500 break-keep">
              지금 돌리면 누가 누구와 짝지어지는지 계산만 해서 보여 줘요. 저장하지 않아서 유저 화면은 그대로고 메일도 안 가요.
              AI 소개글을 만드느라 Claude는 불러요.
            </p>
          </div>
          <div>
            <button type="button" onClick={() => { setMessage(null); setConfirming(true); }} disabled={pending} className={`${button} w-full`}>
              추가 매칭 돌리기
            </button>
            <p className="mt-1.5 text-[11px] leading-relaxed text-zinc-500 break-keep">
              이번 회차(오후 6시~다음 날 오후 6시)에 아직 매칭이 없는 사람만 짝지어 저장해요. 이미 매칭된 사람은 그대로예요.
              새로 매칭된 사람에게 알림 메일이 가요. 오후 6시 자동 매칭이 실패했을 때 써요.
            </p>
          </div>
        </div>
      )}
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
