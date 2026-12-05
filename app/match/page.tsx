import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import Avatar from "@/components/Avatar";
import ChatButton from "@/components/ChatButton";
import WorkCover from "@/components/WorkCover";
import { RATING_LABEL, type Rating } from "@/lib/types";
import { getTodayMatches, type TodayMatch } from "./queries";
import NextMatchButton from "./NextMatchButton";
import ResetMatchesButton from "./ResetMatchesButton";

export const metadata: Metadata = { title: "오늘의 매칭 · BINGO" };

// 오늘의 매칭 (담당: 준희). 기능 명세: app/match/README.md
// matches에서 내가 user_a 또는 user_b이고 오늘(KST) 만든 AI 매칭을 조회 (app/match/queries.ts)
// 매칭을 만드는 쪽: app/api/match (하루 1번)
type MatchItem = TodayMatch;

const TYPE_STYLE = {
  different: { label: "다른 평가", className: "bg-violet-100 text-violet-800 dark:bg-violet-950 dark:text-violet-200" },
  common: { label: "같은 평가", className: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200" },
  taste: { label: "비슷한 취향", className: "bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-200" },
  direct: { label: "대화 신청", className: "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-200" },
} as const;

const dateFormat = new Intl.DateTimeFormat("ko-KR", { month: "long", day: "numeric", weekday: "short", timeZone: "Asia/Seoul" });

export default function MatchPage() {
  return (
    <main>
      <Suspense fallback={<MatchSkeleton />}>
        <TodayMatches />
      </Suspense>

      <p className="px-4 pb-6 text-center text-[11px] text-zinc-400">매칭은 매일 오전 9시에 새로 도착해요.</p>

      {/* 테스트용: 로컬 개발 서버에서만 (배포 사이트에는 안 보임) */}
      {process.env.NODE_ENV !== "production" && <ResetMatchesButton />}
    </main>
  );
}

async function TodayMatches() {
  // 가장 최근 매칭 하나만 보여 준다. "다른 사람 찾기"를 누르면 새 매칭이 생겨서 다음 사람으로 넘어간다
  // (지난 매칭의 대화방은 채팅 탭에 그대로 남는다)
  const [current] = await getTodayMatches();

  return (
    <>
      <header className="px-4 pt-6 pb-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs text-zinc-500">{dateFormat.format(new Date())}</p>
            <h1 className="mt-0.5 text-2xl font-extrabold tracking-tight">오늘의 매칭</h1>
          </div>
          <NextMatchButton hasMatch={!!current} />
        </div>
        <p className="mt-1 text-sm text-zinc-500">
          같은 작품을 본 사람이나 취향이 비슷한 사람 중, 이야기 나누면 좋을 분을 골랐어요.
        </p>
      </header>

      {current ? (
        <div className="px-4 pb-6">
          <MatchCard match={current} />
        </div>
      ) : (
        <div className="px-4 py-16 text-center">
          <p className="text-sm font-semibold">오늘의 매칭을 준비 중이에요</p>
          <p className="mt-1 text-xs text-zinc-500">본 작품을 더 등록하고 감상을 남기면 매칭 확률이 올라가요.</p>
        </div>
      )}
    </>
  );
}

function MatchSkeleton() {
  return (
    <div className="animate-pulse px-4 pt-6" aria-busy>
      <div className="h-3 w-24 rounded bg-zinc-200 dark:bg-zinc-800" />
      <div className="mt-2 h-7 w-40 rounded bg-zinc-200 dark:bg-zinc-800" />
      <div className="mt-6 h-56 rounded-2xl bg-zinc-200 dark:bg-zinc-800" />
    </div>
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

      {/* 비슷한 취향: 겹치는 취향 태그 */}
      {match.match_type === "taste" && match.shared_tags.length > 0 && (
        <div className="flex flex-wrap gap-1.5 bg-zinc-50 px-4 py-3 dark:bg-zinc-900">
          {match.shared_tags.map((tag) => (
            <span key={tag} className="rounded-full bg-sky-100 px-2.5 py-1 text-xs font-semibold text-sky-800 dark:bg-sky-950 dark:text-sky-200">
              #{tag}
            </span>
          ))}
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
