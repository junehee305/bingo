import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import BackHeader from "@/components/BackHeader";
import { requireAdmin } from "@/lib/admin";
import DailyBars from "./DailyBars";
import { DAYS, getDashboard, type Member, type Metric } from "./queries";

export const metadata: Metadata = { title: "관리자 · BINGO", robots: { index: false } };

// 관리자 대시보드 (담당: 준희). 기능 명세: app/admin/README.md
// 숫자(전체 · 오늘) + 최근 14일 일별 그래프, 가입자 목록(최신순). 매칭 목록 · AI 소개글은 /admin/matches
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
  const { metrics, members } = await getDashboard();

  return (
    <>
      <Link
        href="/admin/matches"
        className="mx-4 mt-4 flex items-center justify-between rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200"
      >
        매칭 관리 <span aria-hidden>→</span>
      </Link>

      <section className="px-4 pt-6">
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
    </>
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
        </p>
      </div>
      <time dateTime={m.created_at} className="shrink-0 text-xs text-zinc-500 tabular-nums">
        {joinedFormat.format(new Date(m.created_at))}
      </time>
    </li>
  );
}
