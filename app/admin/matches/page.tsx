import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import BackHeader from "@/components/BackHeader";
import { requireAdmin } from "@/lib/admin";
import { TYPE_LABEL } from "./labels";
import { getMatchesOfDay, type AdminMatch } from "./queries";
import RunMatching from "./RunMatching";

export const metadata: Metadata = { title: "관리자 · BINGO", robots: { index: false } };

// 관리자 매칭 화면 (담당: 준희). 기능 명세: app/admin/README.md
// 하루 = 오후 6시 ~ 다음 날 오후 6시. 주소: /admin/matches?day=2026-12-09 (12/9 오후 6시에 시작한 회차)
const dayFormat = new Intl.DateTimeFormat("ko-KR", { month: "long", day: "numeric", weekday: "short", timeZone: "Asia/Seoul" });
const timeFormat = new Intl.DateTimeFormat("ko-KR", { month: "numeric", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: "Asia/Seoul" });

export default function AdminMatchesPage({ searchParams }: PageProps<"/admin/matches">) {
  return (
    <main>
      <Suspense fallback={<p className="px-4 py-16 text-center text-sm text-zinc-500">불러오는 중…</p>}>
        <AdminMatches searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function AdminMatches({ searchParams }: Pick<PageProps<"/admin/matches">, "searchParams">) {
  await requireAdmin();
  const { day: asked } = await searchParams;
  const { day, prevDay, nextDay, matches } = await getMatchesOfDay(typeof asked === "string" ? asked : undefined);
  const started = matches.filter((m) => m.message_count > 0).length;

  return (
    <>
      <BackHeader title="관리자 · 매칭" backHref="/admin" />
      <RunMatching />

      <div className="flex items-center justify-between px-4 pt-4">
        <Link href={`/admin/matches?day=${prevDay}`} className="rounded-full px-2 py-1 text-sm font-semibold" aria-label="이전 날">
          ←
        </Link>
        <div className="text-center">
          <h2 className="font-bold">{dayFormat.format(new Date(`${day}T18:00:00+09:00`))} 오후 6시부터</h2>
          <p className="text-xs text-zinc-500">
            매칭 {matches.length}개 · 대화 시작 {started}개
          </p>
        </div>
        {nextDay ? (
          <Link href={`/admin/matches?day=${nextDay}`} className="rounded-full px-2 py-1 text-sm font-semibold" aria-label="다음 날">
            →
          </Link>
        ) : (
          <span className="px-2 py-1 text-sm text-zinc-300 dark:text-zinc-700" aria-hidden>→</span>
        )}
      </div>

      {matches.length > 0 ? (
        <ul className="mt-2 divide-y divide-zinc-200 dark:divide-zinc-800">
          {matches.map((match) => (
            <MatchRow key={match.id} match={match} />
          ))}
        </ul>
      ) : (
        <p className="px-4 py-16 text-center text-sm text-zinc-500">이 날 만든 매칭이 없어요.</p>
      )}
    </>
  );
}

function MatchRow({ match: m }: { match: AdminMatch }) {
  return (
    <li className="px-4 py-3 text-sm">
      <div className="flex items-baseline justify-between gap-3">
        <p className="min-w-0 font-semibold break-words">
          <Link href={`/profile/${m.a.id}`}>{m.a.nickname ?? "이름 없음"}</Link> ↔{" "}
          <Link href={`/profile/${m.b.id}`}>{m.b.nickname ?? "이름 없음"}</Link>
        </p>
        <span className={`shrink-0 text-xs ${m.message_count > 0 ? "font-semibold" : "text-zinc-500"}`}>
          {m.message_count > 0 ? `메시지 ${m.message_count}개` : "대화 없음"}
        </span>
      </div>
      <p className="mt-0.5 text-xs text-zinc-500">
        {TYPE_LABEL[m.match_type]}
        {m.work && ` · ${m.work.title}`} · {timeFormat.format(new Date(m.created_at))}
      </p>
      {m.ai_summary && <p className="mt-1 leading-relaxed">{m.ai_summary}</p>}
    </li>
  );
}
