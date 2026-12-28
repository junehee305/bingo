import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import BackHeader from "@/components/BackHeader";
import { requireAdmin } from "@/lib/admin";
import DailyBars from "./DailyBars";
import NorthStarSection from "./NorthStarSection";
import { DAYS, getDashboard, type Member, type Metric, type Rate, type Retention } from "./queries";

export const metadata: Metadata = { title: "관리자 · BINGO", robots: { index: false } };

// 관리자 대시보드 (담당: 준희). 기능 명세: app/admin/README.md
// 재방문율(재방문 · D1 · D3 · D5) + 하루 접속자 그래프, 숫자(전체 · 오늘) + 최근 14일 일별 그래프,
// 가입자 목록(최신순, 마지막 접속), 맨 아래 핵심 지표(NSM · Activation · 새 로그). 매칭 관리는 /admin/matches
const joinedFormat = new Intl.DateTimeFormat("ko-KR", {
  year: "2-digit",
  month: "numeric",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
  timeZone: "Asia/Seoul",
});

export default function AdminPage() {
  return (
    <main>
      <BackHeader title="관리자" backHref="/profile" />
      <Suspense fallback={<p className="px-4 py-16 text-center text-sm text-zinc-500">불러오는 중…</p>}>
        <Dashboard />
      </Suspense>
    </main>
  );
}

async function Dashboard() {
  await requireAdmin();
  const { metrics, members, retention, northStar } = await getDashboard();

  return (
    <>
      <Link
        href="/admin/matches"
        className="mx-4 mt-4 flex items-center justify-between rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200"
      >
        매칭 관리 <span aria-hidden>→</span>
      </Link>

      <RetentionSection retention={retention} />

      <section className="px-4 pt-8">
        <h2 className="text-sm font-bold">최근 {DAYS}일 추이</h2>
        <p className="mt-0.5 text-xs leading-relaxed text-zinc-500">
          큰 숫자는 지금까지 쌓인 전체 개수, 막대 하나는 그날 새로 생긴 개수예요.
          <br />
          한국 시간 자정 기준 · 막대를 누르면 그날 개수가 보여요.
        </p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {metrics.map((metric) => (
            <MetricCard key={metric.key} metric={metric} />
          ))}
        </div>
      </section>

      <section className="pt-8 pb-10">
        <h2 className="px-4 text-sm font-bold">가입자 {members.length}명</h2>
        <p className="mt-0.5 px-4 text-xs text-zinc-500">최신 가입순</p>
        <ul className="mt-2 divide-y divide-zinc-200 dark:divide-zinc-800">
          {members.map((member) => (
            <MemberRow key={member.id} member={member} />
          ))}
        </ul>
      </section>

      <NorthStarSection northStar={northStar} />
    </>
  );
}

/** 재방문: 비율 카드 4개 + 하루 접속자 막대 */
function RetentionSection({ retention: r }: { retention: Retention }) {
  return (
    <section className="px-4 pt-6">
      <h2 className="text-sm font-bold">재방문</h2>
      <p className="mt-0.5 text-xs leading-relaxed text-zinc-500">
        팀(관리자) · 테스트 계정은 빼고, 접속 기록이 쌓이기 시작한 날
        {r.since ? ` (${Number(r.since.slice(5, 7))}월 ${Number(r.since.slice(8))}일)` : ""} 이후 가입한 {r.testers}명 기준이에요.
        <br />
        들어옴 = 그날 앱을 한 번이라도 엶 · 날짜는 한국 시간 자정 기준
      </p>
      <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {r.rates.map((rate) => (
          <RateCard key={rate.key} rate={rate} />
        ))}
      </div>
      <div className="mt-3 rounded-xl border border-zinc-200 px-4 pt-3 pb-3 dark:border-zinc-800">
        <p className="text-xs font-semibold">하루 접속자 수</p>
        <p className="text-[11px] text-zinc-500">그날 앱을 연 사람 (가입 시기 상관없이, 팀 · 테스트 계정 제외)</p>
        <p className="mt-1 text-2xl font-bold tabular-nums">
          {r.activeDaily[r.activeDaily.length - 1]?.count ?? 0}
          <span className="ml-0.5 text-sm font-semibold">명</span>
        </p>
        <p className="mb-3 text-xs text-zinc-500">오늘</p>
        <DailyBars label="하루 접속자 수" unit="명" daily={r.activeDaily} />
      </div>
    </section>
  );
}

function RateCard({ rate: r }: { rate: Rate }) {
  const pct = r.of > 0 ? Math.round((100 * r.count) / r.of) : null;
  return (
    <div className="rounded-xl border border-zinc-200 px-3 py-3 dark:border-zinc-800">
      <p className="text-xs font-semibold">{r.label}</p>
      <p className="mt-1 text-2xl font-bold tabular-nums">
        {pct === null ? "–" : pct}
        {pct !== null && <span className="ml-0.5 text-sm font-semibold">%</span>}
      </p>
      <p className="text-xs text-zinc-500 tabular-nums">{r.of > 0 ? `${r.of}명 중 ${r.count}명` : "아직 셀 사람이 없어요"}</p>
      <p className="mt-1 text-[11px] leading-snug break-keep text-zinc-500">{r.note}</p>
    </div>
  );
}

function MetricCard({ metric: m }: { metric: Metric }) {
  const today = m.daily[m.daily.length - 1]?.count ?? 0;
  return (
    <div className="rounded-xl border border-zinc-200 px-4 pt-3 pb-3 dark:border-zinc-800">
      <p className="text-xs font-semibold">전체 {m.label} 수</p>
      {m.note && <p className="text-[11px] text-zinc-500">{m.note}</p>}
      <p className="mt-1 text-2xl font-bold tabular-nums">
        {m.total.toLocaleString("ko-KR")}
        <span className="ml-0.5 text-sm font-semibold">{m.unit}</span>
      </p>
      <p className="text-xs text-zinc-500">
        오늘 새로 {today}
        {m.unit}
      </p>
      <p className="mt-3 mb-3 text-[11px] text-zinc-500">하루에 새로 생긴 {m.label} 수</p>
      <DailyBars label={`하루에 새로 생긴 ${m.label} 수`} unit={m.unit} daily={m.daily} />
    </div>
  );
}

function MemberRow({ member: m }: { member: Member }) {
  return (
    <li className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm">
      <div className="min-w-0">
        <p className="truncate font-medium">{m.email ?? "(이메일 없음)"}</p>
        <p className="truncate text-xs text-zinc-500">
          {m.nickname ? (
            <Link href={`/profile/${m.id}`} className="underline-offset-2 hover:underline">
              {m.nickname}
            </Link>
          ) : (
            "닉네임 없음"
          )}
          {!m.onboarded && " · 온보딩 안 함"}
          {m.last_visit_at && ` · 마지막 접속 ${joinedFormat.format(new Date(m.last_visit_at))}`}
        </p>
      </div>
      <time dateTime={m.created_at} className="shrink-0 text-xs text-zinc-500 tabular-nums">
        {joinedFormat.format(new Date(m.created_at))}
      </time>
    </li>
  );
}
