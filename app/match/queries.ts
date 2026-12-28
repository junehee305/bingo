// 오늘의 매칭 조회 (담당: 준희). 서버(page.tsx)에서만 쓴다.
// 보안 규칙(RLS)상 내가 당사자인 매칭만 조회된다.
import { connection } from "next/server";
import { createClient as createSupabase } from "@/lib/supabase/server";
import { startOfMatchDayKST } from "@/lib/match/time";
import type { Match, Profile, Rating, Work } from "@/lib/types";

const PROFILE_COLUMNS = "id, nickname, avatar_url, preference, openchat_url, onboarded";
const WORK_COLUMNS = "id, title, creator, type, cover_url";
const MATCH_COLUMNS = "id, user_a, user_b, work_id, match_type, ai_summary, created_at";

export type TodayMatch = Match & {
  partner: Profile;
  work: Work | null;
  my_rating: Rating | null;
  partner_rating: Rating | null;
};

type Row = Match & { a: Profile; b: Profile; work: Work | null };

/** 내 오늘의 AI 매칭 (가장 최근 오후 6시 KST 이후, 최신순). 로그인 안 했으면 빈 목록 */
export async function getTodayMatches(): Promise<TodayMatch[]> {
  await connection(); // 실제 요청 때만 실행 (현재 시각 · 로그인 쿠키 사용)
  const supabase = await createSupabase();
  const { data: claims } = await supabase.auth.getClaims();
  const myId = claims?.claims?.sub;
  if (!myId) return [];

  const { data, error } = await supabase
    .from("matches")
    .select(
      `${MATCH_COLUMNS},
      a:profiles!matches_user_a_fkey(${PROFILE_COLUMNS}),
      b:profiles!matches_user_b_fkey(${PROFILE_COLUMNS}),
      work:works(${WORK_COLUMNS})`,
    )
    .or(`user_a.eq.${myId},user_b.eq.${myId}`)
    .in("match_type", ["common", "different", "taste", "random"])
    .gte("created_at", startOfMatchDayKST())
    .order("created_at", { ascending: false })
    .overrideTypes<Row[], { merge: false }>();
  if (error) throw error;
  if (data.length === 0) return [];

  // 카드에 보여 줄 두 사람의 그 작품 평가
  const workIds = [...new Set(data.map((m) => m.work_id).filter((id): id is string => !!id))];
  const userIds = [...new Set(data.flatMap((m) => [m.user_a, m.user_b]))];
  const { data: ratings, error: ratingError } = await supabase
    .from("user_works")
    .select("user_id, work_id, rating")
    .in("work_id", workIds)
    .in("user_id", userIds)
    .overrideTypes<{ user_id: string; work_id: string; rating: Rating | null }[], { merge: false }>();
  if (ratingError) throw ratingError;
  const ratingOf = (userId: string, workId: string | null) =>
    ratings.find((r) => r.user_id === userId && r.work_id === workId)?.rating ?? null;

  return data.map(({ a, b, work, ...match }) => {
    const partner = match.user_a === myId ? b : a;
    return {
      ...match,
      partner,
      work,
      my_rating: ratingOf(myId, match.work_id),
      partner_rating: ratingOf(partner.id, match.work_id),
    };
  });
}

/** (12/28) 내 매칭 상태: 로그인 안 함 / 매칭 안 켬 / 매칭 중. "매칭 시작하기"를 누른 사람만 오후 6시 매칭에 들어간다 (profiles.match_active) */
export type MatchState = "guest" | "inactive" | "active";

export async function getMyMatchState(): Promise<MatchState> {
  await connection();
  const supabase = await createSupabase();
  const { data: claims } = await supabase.auth.getClaims();
  const myId = claims?.claims?.sub;
  if (!myId) return "guest";
  const { data, error } = await supabase.from("profiles").select("match_active").eq("id", myId).maybeSingle();
  if (error) throw error;
  return data?.match_active ? "active" : "inactive";
}
