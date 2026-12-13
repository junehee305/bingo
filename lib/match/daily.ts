// 하루 1번 전체 매칭 실행 (담당: 준희) — 서버 전용. 서비스 키로 전체 사용자를 읽고 matches에 저장한다.
// 부르는 곳: app/api/match/route.ts (매일 오후 6시 Vercel Cron), app/match/actions.ts (로컬 테스트 버튼)
// 1. 대상: 온보딩을 끝낸 사람. 최근 5일 안에 접속한 사람끼리 먼저, 그 외(5일 넘게 안 들어온 사람)는 그 사람들끼리
// 매칭 대상: 온보딩 마친 사람 중 관리자 · 테스트 계정(@example.com) 제외 (loadPeople)
// 2. 계산: lib/match/engine.ts planDaily (같은 작품 → Claude 취향 짝짓기 → 랜덤, 서로 추천, 홀수면 한 명은 2개)
// 3. 대화거리: lib/match/summary.ts (취향 짝은 짝지을 때 Claude가 같이 써 준다)
import { STARTER_WORKS } from "@/lib/starterWorks";
import { createAdminClient } from "@/lib/supabase/admin";
import { planDaily, scoreWorkPairs, type DailyInput, type MatchPlan } from "./engine";
import { summarizeMatch } from "./summary";
import { ensureTasteCards, pickTastePairs, type TasteProfileInput } from "./taste";
import { daysAgo, startOfMatchDayKST } from "./time";

/** 같은 쌍을 다시 매칭하지 않는 기간 (일). 다른 상대가 아무도 없으면 예외로 다시 묶는다 */
const REMATCH_AFTER_DAYS = 7;
/** 취향 짝짓기 때 Claude에게 보여 줄 좋아한 · 별로였던 작품 수 */
const TASTE_LIKED = 8;
const TASTE_DISLIKED = 5;
/** 이 기간 안에 접속한 사람끼리 먼저 매칭한다 (일) */
const ACTIVE_DAYS = 5;
/** AI 매칭 종류 (direct = 프로필에서 대화 신청은 제외) */
export const AI_MATCH_TYPES = ["common", "different", "taste", "random"];

export type DailyResult = {
  count: number;
  /** 이번에 새로 매칭된 사람 id (저장한 경우 알림 메일 보낼 대상, 겹침 없음) */
  matchedUserIds: string[];
  stats: Record<string, number>;
  matches: ReturnType<typeof describe>[];
};

export async function runDailyMatching({ dry = false, now = Date.now() } = {}): Promise<DailyResult> {
  const supabase = createAdminClient();
  const dayStart = startOfMatchDayKST(now);

  // 1. 데이터 읽기 (채팅 messages는 읽지 않는다)
  const [ratings, posts, recent, todays, people, blockedPairs] = await Promise.all([
    supabase.from("user_works").select("user_id, work_id, rating").not("rating", "is", null).order("created_at", { ascending: false }),
    supabase.from("posts").select("author_id, work_id, content").not("work_id", "is", null).order("created_at", { ascending: false }),
    supabase.from("matches").select("user_a, user_b").gte("created_at", daysAgo(REMATCH_AFTER_DAYS, now)),
    supabase.from("matches").select("user_a, user_b").in("match_type", AI_MATCH_TYPES).gte("created_at", dayStart),
    loadPeople(),
    loadBlockedPairs(),
  ]);
  for (const r of [ratings, posts, recent, todays]) if (r.error) throw r.error;

  // 이번 매칭 시간(오후 6시 이후)에 이미 매칭을 받은 사람은 빼고 (두 번 실행돼도 겹치지 않게), 접속 기준으로 나눈다
  const matchedToday = new Set(todays.data!.flatMap((m) => [m.user_a, m.user_b]));
  const todayCount = new Map<string, number>();
  for (const id of todays.data!.flatMap((m) => [m.user_a, m.user_b])) todayCount.set(id, (todayCount.get(id) ?? 0) + 1);
  const onboardedIds = new Set(people.filter((p) => p.onboarded).map((p) => p.id));
  const onlyOnce = [...todayCount].filter(([id, n]) => n === 1 && onboardedIds.has(id)).map(([id]) => id);
  const moreThanOnce = [...todayCount].filter(([id, n]) => n > 1 && onboardedIds.has(id)).map(([id]) => id);
  const activeSince = daysAgo(ACTIVE_DAYS, now);
  const targets = people.filter((p) => p.onboarded && !matchedToday.has(p.id));
  const active = targets.filter((p) => p.last_seen_at && p.last_seen_at >= activeSince).map((p) => p.id);
  const inactive = targets.filter((p) => !active.includes(p.id)).map((p) => p.id);

  // 2. 계산 (취향 카드는 대상자 것만. 재료가 바뀐 사람만 Claude로 새로 만든다)
  const tasteCards = targets.length >= 2 ? await ensureTasteCards(targets.map((p) => p.id), { save: !dry }) : [];
  const input: DailyInput = {
    pools: [active, inactive],
    ratings: ratings.data!,
    posts: posts.data!,
    recentMatches: recent.data!,
    blockedPairs,
    starterWorkIds: await loadStarterWorkIds(),
    // (준희 추가) 혼자 남은 사람의 상대 후보: 이번 회차 매칭이 1개뿐인 사람 → 그다음 나머지 (온보딩 마친 사람만)
    extraPartners: [onlyOnce, moreThanOnce],
  };
  const tasteInputs = await loadTasteInputs(tasteCards, ratings.data!).catch((e) => {
    console.warn("[match] 취향 재료를 읽지 못해서 취향 짝짓기를 건너뛰어요:", e instanceof Error ? e.message : e);
    return [];
  });
  const plans = await planDaily(input, (userIds, avoid) => pickTastePairs(tasteInputs, userIds, avoid));

  // 3. 대화거리 재료: 작품 제목 · 감상글 · 취향 요약 · 최근 평가한 작품
  const userIds = [...new Set(plans.flatMap((p) => [p.user_a, p.user_b]))];
  const myRatings = ratings.data!.filter((r) => userIds.includes(r.user_id));
  const workIds = [...new Set([...plans.map((p) => p.work_id), ...myRatings.map((r) => r.work_id)].filter((id): id is string => !!id))];
  const [profiles, works] = await Promise.all([
    supabase.from("profiles").select("id, nickname").in("id", userIds),
    supabase.from("works").select("id, title").in("id", workIds),
  ]);
  if (profiles.error) throw profiles.error;
  if (works.error) throw works.error;
  const nickname = new Map(profiles.data.map((p) => [p.id as string, (p.nickname as string | null) ?? "이름 없음"]));
  const title = new Map(works.data.map((w) => [w.id as string, w.title as string]));
  const postOf = new Map<string, string>();
  for (const p of posts.data!) {
    const key = `${p.author_id}|${p.work_id}`;
    if (!postOf.has(key)) postOf.set(key, p.content as string); // 최신 글 1개
  }
  const tasteOf = new Map(tasteCards.map((c) => [c.user_id, c.summary]));
  const worksOf = (userId: string) =>
    myRatings.filter((r) => r.user_id === userId).slice(0, 3).map((r) => title.get(r.work_id)).filter((t): t is string => !!t);

  const rows = await Promise.all(
    plans.map(async (p) => ({
      plan: p,
      ai_summary: p.ai_summary ?? await summarizeMatch(p, {
        title: p.work_id ? (title.get(p.work_id) ?? "작품") : null,
        postA: postOf.get(`${p.user_a}|${p.work_id}`),
        postB: postOf.get(`${p.user_b}|${p.work_id}`),
        tasteA: tasteOf.get(p.user_a),
        tasteB: tasteOf.get(p.user_b),
        worksA: worksOf(p.user_a),
        worksB: worksOf(p.user_b),
      }),
    })),
  );

  // 4. 저장 (dry run이면 저장하지 않고 결과만)
  if (!dry && rows.length > 0) {
    const { error } = await supabase.from("matches").insert(
      rows.map(({ plan, ai_summary }) => ({
        user_a: plan.user_a,
        user_b: plan.user_b,
        work_id: plan.work_id,
        match_type: plan.match_type,
        ai_summary,
      })),
    );
    if (error) throw error;
  }

  return {
    count: rows.length,
    matchedUserIds: [...new Set(rows.flatMap(({ plan }) => [plan.user_a, plan.user_b]))],
    stats: {
      people: people.length,
      onboarded: people.filter((p) => p.onboarded).length,
      alreadyMatchedThisRound: matchedToday.size,
      activeUsers: active.length,
      inactiveUsers: inactive.length,
      tasteCards: tasteCards.length,
      tastePairs: plans.filter((p) => p.match_type === "taste").length,
      starterPairs: plans.filter((p) => p.starter).length,
      workPairs: scoreWorkPairs(input).length,
      recentMatchedPairs: input.recentMatches.length,
    },
    matches: rows.map(({ plan, ai_summary }) => describe(plan, ai_summary, nickname, title)),
  };
}

/** 온보딩 목록 작품(lib/starterWorks.ts)의 works.id. 못 읽으면 빈 목록 → 목록 작품도 보통 작품처럼 친다 */
async function loadStarterWorkIds(): Promise<string[]> {
  const { data, error } = await createAdminClient()
    .from("works")
    .select("id, source, external_id")
    .in("external_id", STARTER_WORKS.map((w) => w.external_id));
  if (error) {
    console.warn("[match] 목록 작품을 읽지 못했어요:", error.message);
    return [];
  }
  return (data as { id: string; source: string; external_id: string }[])
    .filter((w) => STARTER_WORKS.some((s) => s.source === w.source && s.external_id === w.external_id))
    .map((w) => w.id);
}

/** 취향 짝짓기 재료: 카드가 있는 사람마다 좋아한 · 별로였던 작품 제목 (최근 평가 순서) */
async function loadTasteInputs(
  cards: { user_id: string; summary: string }[],
  ratings: { user_id: string; work_id: string; rating: number }[],
): Promise<TasteProfileInput[]> {
  if (cards.length === 0) return [];
  const ids = new Set(cards.map((c) => c.user_id));
  const mine = ratings.filter((r) => ids.has(r.user_id));
  const workIds = [...new Set(mine.map((r) => r.work_id))];
  const { data, error } = workIds.length
    ? await createAdminClient().from("works").select("id, title").in("id", workIds)
    : { data: [], error: null };
  if (error) throw error;
  const title = new Map((data as { id: string; title: string }[]).map((w) => [w.id, w.title]));
  const titles = (userId: string, rating: number, limit: number) =>
    mine.filter((r) => r.user_id === userId && r.rating === rating).map((r) => title.get(r.work_id)).filter((t): t is string => !!t).slice(0, limit);
  return cards.map((c) => ({
    user_id: c.user_id,
    summary: c.summary,
    liked: titles(c.user_id, 5, TASTE_LIKED),
    disliked: titles(c.user_id, 1, TASTE_DISLIKED),
  }));
}

/** (남길 추가) 지금 차단 중인 쌍 (어느 쪽이 차단했든). 이 쌍은 매칭하지 않는다.
 *  user_blocks 테이블이 아직 없으면(migration 전) 차단 없이 매칭한다 */
async function loadBlockedPairs(): Promise<{ user_a: string; user_b: string }[]> {
  const supabase = createAdminClient();
  const { data, error } = await supabase.from("user_blocks").select("blocker_id, blocked_id").is("unblocked_at", null);
  if (error) {
    console.warn("[match] user_blocks를 읽지 못해서 차단 없이 매칭해요:", error.message);
    return [];
  }
  return (data as { blocker_id: string; blocked_id: string }[]).map((b) => ({ user_a: b.blocker_id, user_b: b.blocked_id }));
}

type Person = { id: string; onboarded: boolean; last_seen_at: string | null };

/** 매칭 대상 후보. profiles.last_seen_at 칸이 아직 없으면(migration 전) 모두 5일 넘게 안 들어온 사람으로 친다 */
async function loadPeople(): Promise<Person[]> {
  const supabase = createAdminClient();
  const excluded = await loadExcludedIds();
  const keep = (list: Person[]) => list.filter((p) => !excluded.has(p.id));
  const withSeen = await supabase.from("profiles").select("id, onboarded, last_seen_at");
  if (!withSeen.error) return keep(withSeen.data as Person[]);
  console.warn("[match] profiles.last_seen_at을 읽지 못해서 접속 기준 없이 매칭해요:", withSeen.error.message);
  const basic = await supabase.from("profiles").select("id, onboarded");
  if (basic.error) throw basic.error;
  return keep((basic.data as Omit<Person, "last_seen_at">[]).map((p) => ({ ...p, last_seen_at: null })));
}

/** (준희 추가) 매칭에서 빼는 사람: 관리자(admins 테이블)와 테스트 계정(@example.com).
 *  관리자끼리 테스트할 때는 관리자 화면의 "관리자끼리 매칭"(lib/match/adminPairs.ts)을 쓴다 */
async function loadExcludedIds(): Promise<Set<string>> {
  const supabase = createAdminClient();
  const { data: admins, error } = await supabase.from("admins").select("user_id");
  if (error) throw error;
  const ids = new Set(admins.map((a) => a.user_id as string));
  for (let page = 1; ; page++) {
    const { data, error: usersError } = await supabase.auth.admin.listUsers({ page, perPage: 1000 });
    if (usersError) throw usersError;
    for (const u of data.users) if (u.email?.endsWith("@example.com")) ids.add(u.id);
    if (data.users.length < 1000) break;
  }
  return ids;
}

function describe(plan: MatchPlan, summary: string, nickname: Map<string, string>, title: Map<string, string>) {
  return {
    a: nickname.get(plan.user_a),
    b: nickname.get(plan.user_b),
    work: plan.work_id ? title.get(plan.work_id) : null,
    type: plan.match_type,
    score: plan.score,
    extra: plan.extra ?? false,
    reasons: plan.reasons,
    summary,
  };
}
