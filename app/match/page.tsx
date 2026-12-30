import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import Avatar from "@/components/Avatar";
import ChatButton from "@/components/ChatButton";
import TrackEvent from "@/components/TrackEvent";
import WorkCover from "@/components/WorkCover";
import { MATCH_HOUR_KST, startOfMatchDayKST } from "@/lib/match/time";
import { RATING_LABEL, type Rating } from "@/lib/types";
import { getMyMatchState, getTodayMatches, type TodayMatch } from "./queries";
import StopMatchingButton from "./StopMatchingButton";

export const metadata: Metadata = { title: "오늘의 매칭 · BINGO" };

// 오늘의 매칭 (담당: 준희). 기능 명세: app/match/README.md
// matches에서 내가 user_a 또는 user_b이고 가장 최근 오후 6시(KST) 이후에 만든 AI 매칭을 조회 (app/match/queries.ts)
// 매칭을 만드는 쪽: app/api/match (매일 오후 6시) → lib/match/daily.ts
// 매칭 종류(같은 평가 · 취향 · 랜덤)는 보여 주지 않고, AI가 만든 대화거리만 보여 준다
// (12/28) 로그인 없이도 열린다. 로그인 안 함 · 매칭 안 켬 → 소개 + "매칭 시작하기"(/match/start) / 매칭 중 → 오늘의 매칭 + 아래 "매칭 중지"
type MatchItem = TodayMatch;

const dateFormat = new Intl.DateTimeFormat("ko-KR", { month: "long", day: "numeric", weekday: "short", timeZone: "Asia/Seoul" });

export default function MatchPage() {
  return (
    <main>
      <Suspense fallback={<MatchSkeleton />}>
        <MatchView />
      </Suspense>
    </main>
  );
}

async function MatchView() {
  const state = await getMyMatchState();
  if (state !== "active") return <MatchIntro loggedIn={state === "inactive"} />;
  return <TodayMatches />;
}

/** 다음 매칭이 도착하는 때: 오후 6시 전이면 "오늘", 지났으면 "내일" (한국 시간) */
function nextMatchDay() {
  const hourKST = new Date(Date.now() + 9 * 60 * 60 * 1000).getUTCHours();
  return hourKST < MATCH_HOUR_KST ? "오늘" : "내일";
}

/** 매칭을 켜지 않은 사람(로그인 안 한 사람 포함)에게 보이는 소개 */
function MatchIntro({ loggedIn }: { loggedIn: boolean }) {
  return (
    <div className="px-4 pt-6 pb-10">
      <h1 className="text-2xl font-semibold tracking-tight">오늘의 매칭</h1>
      <p className="mt-2 text-sm leading-relaxed break-keep text-zinc-600 dark:text-zinc-400">
        <b className="font-semibold text-foreground">매일 오후 6시</b>, 작품 취향이 비슷한 분을 한 명씩 이어 드려요. AI가 두 분이 나눌 만한 이야깃거리도 함께 알려 드려요.
      </p>

      <Link
        href="/match/start"
        className="mt-6 block rounded-lg bg-foreground py-3 text-center text-sm font-semibold text-background"
      >
        매칭 시작하기
      </Link>
      <p className="mt-2 text-center text-xs text-zinc-500">
        {loggedIn ? "본 작품 몇 개만 고르면 바로 시작돼요." : "로그인하고 본 작품 몇 개만 고르면 시작돼요."}
      </p>
    </div>
  );
}

async function TodayMatches() {
  // 오늘 매칭을 모두 보여 준다. 보통 1개, 사람 수가 홀수인 날은 한 사람이 2개를 받을 수 있다
  // (지난 매칭의 대화방은 채팅 탭에 그대로 남는다)
  const matches = await getTodayMatches();

  return (
    <>
      {/* (남길 추가) 행동 로그: 매칭 화면을 봄 + 그때 보인 매칭 수 (매칭을 보고도 대화 안 한 사람 구분용, lib/events.ts) */}
      <TrackEvent name="match_viewed" properties={{ match_count: matches.length }} />
      <header className="px-4 pt-6 pb-4">
        {/* 매칭이 시작된 날(가장 최근 오후 6시)의 날짜. 다음날 오전에 봐도 어제 저녁 매칭이면 어제 날짜 */}
        <p className="text-xs text-zinc-500">{dateFormat.format(new Date(startOfMatchDayKST()))}</p>
        <h1 className="mt-0.5 text-2xl font-semibold tracking-tight">오늘의 매칭</h1>
        <p className="mt-1 text-sm text-zinc-500">오늘 이야기 나눠 보면 좋을 분이에요.</p>
      </header>

      {matches.length > 0 ? (
        <div className="space-y-4 px-4 pb-6">
          {matches.map((match) => (
            <MatchCard key={match.id} match={match} />
          ))}
        </div>
      ) : (
        <div className="px-4 py-16 text-center">
          <p className="text-sm font-semibold">매칭을 준비 중이에요</p>
          <p className="mt-1 text-xs text-zinc-500">{nextMatchDay()} 오후 6시에 도착해요.</p>
          <p className="mt-3 text-xs font-semibold break-keep text-rose-800 dark:text-rose-300">
            감상한 작품을 많이 등록할수록 더 잘 맞는 분을 찾아 드려요.
          </p>
        </div>
      )}

      {/* 매칭 중지: 다음 오후 6시 매칭부터 빠진다 */}
      <div className="px-4 pb-8 text-center">
        <StopMatchingButton />
      </div>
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

  return (
    <article className="overflow-hidden rounded-2xl border border-zinc-200 dark:border-zinc-800">
      {/* 상대 */}
      <div className="flex items-center gap-3 p-4">
        <Avatar src={partner.avatar_url} href={`/profile/${partner.id}`} size={48} label={partner.nickname ?? undefined} />
        <div className="min-w-0 flex-1">
          <Link href={`/profile/${partner.id}`} className="block truncate font-bold">
            {partner.nickname ?? "이름 없음"}
          </Link>
          {partner.preference && (
            <p className="truncate text-xs text-zinc-500">{partner.preference}</p>
          )}
        </div>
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

      {/* AI 대화거리 */}
      {match.ai_summary && (
        <div className="mx-4 mt-4 rounded-lg bg-brand-soft px-4 py-3">
          <p className="text-sm font-semibold">이런 얘기 해 보세요</p>
          <p className="mt-1 text-sm leading-relaxed">{match.ai_summary}</p>
        </div>
      )}

      <div className="p-4">
        <ChatButton matchId={match.id} from="match" />
      </div>
    </article>
  );
}

function RatingText({ rating }: { rating: Rating | null }) {
  if (!rating) return <span>평가 없음</span>;
  const color = rating === 5 ? "text-emerald-700 dark:text-emerald-400" : rating === 1 ? "text-rose-700 dark:text-rose-400" : "";
  return <span className={`font-semibold ${color}`}>{RATING_LABEL[rating]}</span>;
}
