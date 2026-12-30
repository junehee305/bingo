// 관리자 대시보드 맨 아래 "핵심 지표" 보드 (담당: 준희, 12/28). 계산: northStar.ts, 정의: docs/METRICS.md
// NSM(주간 교류한 사용자 수) = WAU × 참여율 × 교류 성공률, Activation rate, 새로 심은 로그(최근 7일)
import type { NorthStar, WeekRow } from "./northStar";

const TRIGGER_LABEL: Record<string, string> = {
  like: "좋아요",
  comment: "댓글",
  bookmark: "작품 즐겨찾기",
  link: "로그인 필요한 화면 링크",
  page: "채팅 탭",
  redirect: "주소 직접 열기",
};

const pct = (count: number, of: number) => (of > 0 ? `${Math.round((100 * count) / of)}%` : "–");

/** "12/14~", 이번 주면 "(이번 주)", 접속 기록이 그 주 중간부터 있으면 "(12/12부터)" */
function weekLabel(w: WeekRow, since: string | null) {
  const md = (day: string) => day.slice(5).split("-").map(Number).join("/");
  const partial = since && since > w.start ? ` (${md(since)}부터)` : "";
  return `${md(w.start)}~${w.current ? " (이번 주)" : partial}`;
}

export default function NorthStarSection({ northStar: ns }: { northStar: NorthStar }) {
  const now = ns.weeks[ns.weeks.length - 1];
  const prev = ns.weeks[ns.weeks.length - 2];
  const a = ns.activation;
  const logs = ns.newLogs;

  return (
    <section className="border-t border-zinc-200 px-4 pt-8 pb-12 dark:border-zinc-800">
      <h2 className="text-sm font-bold">핵심 지표</h2>
      <p className="mt-0.5 text-xs leading-relaxed text-zinc-500">
        팀(관리자) · 테스트 계정은 빼고 계산해요. 주는 월요일~일요일 (한국 시간).
        {ns.since && ` 접속 기록은 ${Number(ns.since.slice(5, 7))}월 ${Number(ns.since.slice(8))}일부터 있어요.`}
      </p>

      {/* NSM 큰 숫자 */}
      <div className="mt-3 grid grid-cols-2 gap-3">
        <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 dark:border-amber-800 dark:bg-amber-950">
          <p className="text-xs font-semibold">NSM · 주간 교류한 사용자</p>
          <p className="mt-1 text-3xl font-bold tabular-nums">
            {now.interacted}
            <span className="ml-0.5 text-sm font-semibold">명</span>
          </p>
          <p className="text-xs text-zinc-600 tabular-nums dark:text-zinc-400">
            이번 주 (진행 중){prev && ` · 지난주 ${prev.interacted}명`}
          </p>
        </div>
        <div className="rounded-xl border border-zinc-200 px-4 py-3 dark:border-zinc-800">
          <p className="text-xs font-semibold">Activation rate</p>
          <p className="mt-1 text-3xl font-bold tabular-nums">{pct(a.count, a.of)}</p>
          <p className="text-xs text-zinc-500 tabular-nums">
            {a.of > 0 ? `${a.of}명 중 ${a.count}명` : "아직 셀 사람이 없어요"}
            {a.waiting > 0 && ` · 3일 안 지난 ${a.waiting}명 제외`}
          </p>
        </div>
      </div>

      {/* 주별 분해: WAU → 참여 → 교류 성공 */}
      <div className="mt-3 overflow-x-auto rounded-xl border border-zinc-200 dark:border-zinc-800">
        <table className="w-full min-w-[22rem] text-xs tabular-nums">
          <thead className="text-zinc-500">
            <tr className="border-b border-zinc-200 dark:border-zinc-800">
              <th className="px-3 py-2 text-left font-semibold">주</th>
              <th className="px-2 py-2 text-right font-semibold">WAU</th>
              <th className="px-2 py-2 text-right font-semibold">참여율</th>
              <th className="px-2 py-2 text-right font-semibold">교류 성공률</th>
              <th className="px-3 py-2 text-right font-semibold">NSM</th>
            </tr>
          </thead>
          <tbody>
            {[...ns.weeks].reverse().map((w) => (
              <tr key={w.start} className="border-b border-zinc-100 last:border-0 dark:border-zinc-900">
                <td className="px-3 py-2 whitespace-nowrap">{weekLabel(w, ns.since)}</td>
                <td className="px-2 py-2 text-right">{w.wau}</td>
                <td className="px-2 py-2 text-right">
                  {pct(w.participants, w.wau)}
                  <span className="block text-[10px] text-zinc-500">
                    {w.participants}명 (글 {w.byPost} · 매칭 {w.byMatch})
                  </span>
                </td>
                <td className="px-2 py-2 text-right">
                  {pct(w.interacted, w.participants)}
                  <span className="block text-[10px] text-zinc-500">
                    받은 댓글 {w.byCommentReceived} · 단 댓글 {w.byCommentGiven} · 대화 {w.byChat}
                  </span>
                </td>
                <td className="px-3 py-2 text-right text-sm font-bold">{w.interacted}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-1 text-[11px] text-zinc-500">
        Activation 교류 종류: 받은 댓글 {a.byCommentReceived} · 단 댓글 {a.byCommentGiven} · 대화 {a.byChat}명 (겹치면 각각 셈)
      </p>

      {/* 새로 심은 로그 */}
      <div className="mt-5 rounded-xl border border-zinc-200 px-4 py-3 dark:border-zinc-800">
        <p className="text-xs font-semibold">새 로그 · 최근 7일</p>
        <p className="text-[11px] text-zinc-500">
          {logs.since ? "12월 28일부터 쌓이기 시작했어요." : "아직 쌓인 기록이 없어요 (12월 28일 배포 후부터 쌓여요)."}
        </p>
        <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs tabular-nums sm:grid-cols-3">
          <Stat label="로그인 안 한 방문 (브라우저)" value={logs.anonVisitors} />
          <Stat label="└ 그중 나중에 로그인" value={logs.anonLaterLoggedIn} />
          <Stat label="로그인 팝업 뜬 횟수" value={logs.loginPrompts} />
          <Stat label="가입 완료 (온보딩 마침)" value={logs.onboardingCompleted} />
          <Stat label="매칭 시작" value={logs.matchStarted} />
          <Stat label="매칭 중지" value={logs.matchStopped} />
        </dl>
        {logs.loginPromptsByTrigger.length > 0 && (
          <p className="mt-2 text-[11px] text-zinc-500">
            팝업이 뜬 이유:{" "}
            {logs.loginPromptsByTrigger.map((t) => `${TRIGGER_LABEL[t.trigger] ?? t.trigger} ${t.count}`).join(" · ")}
          </p>
        )}
      </div>

      {/* 정의 */}
      <details className="mt-4 text-[11px] leading-relaxed text-zinc-500">
        <summary className="tap-text cursor-pointer font-semibold">지표 정의</summary>
        <ul className="mt-1 list-disc space-y-0.5 pl-4 break-keep">
          <li>NSM = WAU × 참여율 × 교류 성공률 = 그 주에 교류한 참여자 수</li>
          <li>WAU: 그 주에 로그인한 상태로 앱을 한 번이라도 연 사람</li>
          <li>참여율: WAU 중 그 주에 글을 썼거나 AI 매칭(오후 6시)을 받은 사람</li>
          <li>교류 성공률: 참여한 사람 중 그 주에 교류가 있었던 사람</li>
          <li>
            교류: 내 글에 남이 댓글을 담 / 남의 글에 댓글을 담 / 한 채팅방에서 3턴 이상 (같은 사람이 연달아 보낸 건 한 턴,
            인사만 주고받은 2턴은 제외). 내 글에 단 내 댓글, 테스트 계정(@example.com)과의 교류는 세지 않아요. 상대가 팀이면 세요.
          </li>
          <li>Activation rate: 가입 후 72시간 안에 교류한 사람 / 가입한 지 72시간이 지난 사람</li>
        </ul>
      </details>
    </section>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div>
      <dt className="text-[11px] text-zinc-500">{label}</dt>
      <dd className="text-base font-bold">{value}</dd>
    </div>
  );
}
