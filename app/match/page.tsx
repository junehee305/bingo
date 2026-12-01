import type { Metadata } from "next";
import Link from "next/link";
import Avatar from "@/components/Avatar";
import ChatButton from "@/components/ChatButton";
import WorkCover from "@/components/WorkCover";
import { DUMMY_ME_ID, getDummyTodayMatches } from "@/lib/dummy";
import { RATING_LABEL, type Rating } from "@/lib/types";

export const metadata: Metadata = { title: "오늘의 매칭 · BINGO" };

// 오늘의 매칭 (담당: 준희). 기능 명세: app/match/README.md
// 지금은 lib/dummy.ts 더미 매칭, "나" = DUMMY_ME_ID.
// DB 연결 시: matches에서 내가 user_a 또는 user_b이고 오늘(KST) 만든 것 조회 → <Suspense>로 감싼다.
type MatchItem = ReturnType<typeof getDummyTodayMatches>[number];

const TYPE_STYLE = {
  different: { label: "다른 관점", className: "bg-violet-100 text-violet-800 dark:bg-violet-950 dark:text-violet-200" },
  common: { label: "같은 관점", className: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200" },
  direct: { label: "대화 신청", className: "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-200" },
} as const;

const dateFormat = new Intl.DateTimeFormat("ko-KR", { month: "long", day: "numeric", weekday: "short", timeZone: "Asia/Seoul" });

export default function MatchPage() {
  const matches = getDummyTodayMatches(DUMMY_ME_ID);

  return (
    <main>
      <header className="px-4 pt-6 pb-4">
        <p className="text-xs text-zinc-500">
          {matches[0] ? dateFormat.format(new Date(matches[0].created_at)) : "오늘"}
        </p>
        <h1 className="mt-0.5 text-2xl font-extrabold tracking-tight">오늘의 매칭</h1>
        <p className="mt-1 text-sm text-zinc-500">
          같은 작품을 본 사람 중, 이야기 나누면 좋을 분을 AI가 골랐어요.
        </p>
      </header>

      {matches.length > 0 ? (
        <ul className="space-y-4 px-4 pb-6">
          {matches.map((m) => (
            <li key={m.id}>
              <MatchCard match={m} />
            </li>
          ))}
        </ul>
      ) : (
        <div className="px-4 py-16 text-center">
          <p className="text-sm font-semibold">오늘의 매칭을 준비 중이에요</p>
          <p className="mt-1 text-xs text-zinc-500">본 작품을 더 등록하고 감상을 남기면 매칭 확률이 올라가요.</p>
        </div>
      )}

      <p className="px-4 pb-6 text-center text-[11px] text-zinc-400">
        매칭은 매일 오전 9시에 새로 도착해요. (지금은 더미 데이터)
      </p>
    </main>
  );
}

function MatchCard({ match }: { match: MatchItem }) {
  const { partner, work } = match;
  const type = TYPE_STYLE[match.match_type];

  return (
    <article className="overflow-hidden rounded-2xl border border-zinc-200 dark:border-zinc-800">
      {/* 상대 */}
      <div className="flex items-center gap-3 p-4">
        <Avatar href={`/profile/${partner.id}`} size={48} label={partner.nickname ?? undefined} />
        <div className="min-w-0 flex-1">
          <Link href={`/profile/${partner.id}`} className="block truncate font-bold">
            {partner.nickname ?? "이름 없음"}
          </Link>
          {partner.preference && (
            <p className="truncate text-xs text-zinc-500">{partner.preference}</p>
          )}
        </div>
        <span className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold ${type.className}`}>
          {type.label}
        </span>
      </div>

      {/* 연결된 작품 + 서로의 평가 */}
      {work && (
        <div className="flex items-center gap-3 bg-zinc-50 px-4 py-3 dark:bg-zinc-900">
          <WorkCover work={work} size="sm" href={`/board/work/${work.id}`} />
          <div className="min-w-0 flex-1">
            <Link href={`/board/work/${work.id}`} className="block truncate text-sm font-semibold">
              {work.title}
            </Link>
            <p className="mt-0.5 text-xs text-zinc-500">
              나 <RatingText rating={match.my_rating} /> · 상대 <RatingText rating={match.partner_rating} />
            </p>
          </div>
        </div>
      )}

      {/* AI 요약 */}
      {match.ai_summary && (
        <div className="px-4 pt-3">
          <p className="text-[11px] font-semibold text-zinc-500">AI가 본 두 분</p>
          <p className="mt-1 text-sm leading-relaxed">{match.ai_summary}</p>
        </div>
      )}

      <div className="p-4">
        <ChatButton matchId={match.id} />
      </div>
    </article>
  );
}

function RatingText({ rating }: { rating: Rating | null }) {
  if (!rating) return <span>평가 없음</span>;
  const color = rating === 5 ? "text-emerald-700 dark:text-emerald-400" : rating === 1 ? "text-rose-700 dark:text-rose-400" : "";
  return <span className={`font-semibold ${color}`}>{RATING_LABEL[rating]}</span>;
}
