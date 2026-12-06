"use server";
// 오늘의 매칭 저장 (담당: 준희). Server Action: 화면에서 부르지만 서버에서 실행된다.
// 로그인한 내 권한으로 저장한다: DB 보안 규칙상 내가 포함된 매칭은 내가 만들 수 있다 (서비스 키 불필요).
import { refresh } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { planNextForUser, type TasteCard } from "@/lib/match/engine";
import { summarizeMatch } from "@/lib/match/summary";
import { ensureTasteCards } from "@/lib/match/taste";
import type { Rating } from "@/lib/types";

type Result = { ok: true } | { ok: false; error: string };

/** 취향 카드를 만들어 볼 최대 인원 (Claude 호출을 아끼려고) */
const TASTE_POOL = 30;

/** "다른 사람 찾기": 아직 AI 매칭된 적 없는 사람 중 점수가 가장 높은 사람과 새 매칭을 만든다.
 *  같이 본 작품이 있는 사람이 먼저, 없으면 비슷한 취향인 사람. */
export async function findNextMatch(): Promise<Result> {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const myId = claims?.claims?.sub;
  if (!myId) return { ok: false, error: "로그인이 필요해요." };

  const [ratings, posts, mine] = await Promise.all([
    supabase.from("user_works").select("user_id, work_id, rating").not("rating", "is", null),
    supabase.from("posts").select("author_id, work_id, content").not("work_id", "is", null).order("created_at", { ascending: false }),
    supabase
      .from("matches")
      .select("user_a, user_b")
      .in("match_type", ["common", "different", "taste"])
      .or(`user_a.eq.${myId},user_b.eq.${myId}`),
  ]);
  if (ratings.error || posts.error || mine.error) return { ok: false, error: "매칭 정보를 불러오지 못했어요." };

  const input = { ratings: ratings.data as { user_id: string; work_id: string; rating: Rating }[], posts: posts.data };
  const excluded = mine.data.map((m) => (m.user_a === myId ? m.user_b : m.user_a));

  // 1. 같이 본 작품이 있는 사람
  let plan = planNextForUser(input, myId, excluded);
  let tasteCards: TasteCard[] = [];

  // 2. 없으면 비슷한 취향인 사람 (나와 후보들의 취향 카드를 준비해서)
  if (!plan) {
    const { data: people } = await supabase.from("profiles").select("id").neq("id", myId);
    const skip = new Set(excluded);
    const pool = (people ?? [])
      .map((p) => p.id as string)
      .filter((id) => !skip.has(id))
      .sort(() => Math.random() - 0.5)
      .slice(0, TASTE_POOL);
    if (pool.length > 0) {
      tasteCards = await ensureTasteCards([myId, ...pool]);
      if (!tasteCards.some((c) => c.user_id === myId)) {
        return { ok: false, error: "취향을 알 수 있는 정보가 아직 없어요. 감상한 작품이나 취향 소개를 먼저 남겨주세요." };
      }
      plan = planNextForUser({ ...input, tasteCards }, myId, excluded);
    }
  }
  if (!plan) {
    return { ok: false, error: "지금은 더 매칭할 사람이 없어요. 본 작품을 더 등록하면 매칭 상대가 늘어나요." };
  }
  const workId = plan.work_id;

  const { data: work } = plan.work_id
    ? await supabase.from("works").select("title").eq("id", plan.work_id).maybeSingle<{ title: string }>()
    : { data: null };
  const postOf = (userId: string) =>
    (posts.data.find((p) => p.author_id === userId && p.work_id === workId)?.content as string | undefined) ?? null;
  const tasteOf = (userId: string) => tasteCards.find((c) => c.user_id === userId)?.summary ?? null;

  const ai_summary = await summarizeMatch(plan, {
    title: plan.work_id ? (work?.title ?? "작품") : null,
    postA: postOf(plan.user_a),
    postB: postOf(plan.user_b),
    tasteA: tasteOf(plan.user_a),
    tasteB: tasteOf(plan.user_b),
  });

  const { error } = await supabase.from("matches").insert({
    user_a: plan.user_a,
    user_b: plan.user_b,
    work_id: plan.work_id,
    match_type: plan.match_type,
    ai_summary,
  });
  if (error) return { ok: false, error: "매칭을 저장하지 못했어요. 잠시 후 다시 시도해 주세요." };

  refresh(); // 화면을 새 매칭으로 다시 그린다
  return { ok: true };
}

/** 테스트용 "내 매칭 초기화": 내가 들어간 AI 매칭(같은 평가 · 다른 평가 · 비슷한 취향)과 그 채팅을 지운다.
 *  프로필에서 연 대화(direct)는 남긴다. 로컬 개발 서버(npm run dev)에서만 동작한다.
 *  matches에는 삭제 보안 규칙이 없어서 서비스 키로 지운다 (내 매칭만 지우도록 아래에서 직접 거른다). */
export async function resetMyMatches(): Promise<{ ok: true; deleted: number } | { ok: false; error: string }> {
  if (process.env.NODE_ENV === "production") return { ok: false, error: "테스트 서버에서만 쓸 수 있어요." };

  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const myId = claims?.claims?.sub;
  if (!myId) return { ok: false, error: "로그인이 필요해요." };

  const { error, count } = await createAdminClient()
    .from("matches")
    .delete({ count: "exact" })
    .in("match_type", ["common", "different", "taste"])
    .or(`user_a.eq.${myId},user_b.eq.${myId}`);
  if (error) return { ok: false, error: "초기화하지 못했어요." };

  refresh();
  return { ok: true, deleted: count ?? 0 };
}
