"use server";
// 오늘의 매칭 저장 (담당: 준희). Server Action: 화면에서 부르지만 서버에서 실행된다.
// 로그인한 내 권한으로 저장한다: DB 보안 규칙상 내가 포함된 매칭은 내가 만들 수 있다 (서비스 키 불필요).
import { refresh } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { planNextForUser } from "@/lib/match/engine";
import { summarizeMatch } from "@/lib/match/summary";
import type { Rating } from "@/lib/types";

type Result = { ok: true } | { ok: false; error: string };

/** "다른 사람 찾기": 아직 AI 매칭된 적 없는 사람 중 점수가 가장 높은 사람과 새 매칭을 만든다 */
export async function findNextMatch(): Promise<Result> {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const myId = claims?.claims?.sub;
  if (!myId) return { ok: false, error: "로그인이 필요해요." };

  const [ratings, posts, mine] = await Promise.all([
    supabase.from("user_works").select("user_id, work_id, rating").not("rating", "is", null),
    supabase.from("posts").select("author_id, work_id").not("work_id", "is", null),
    supabase
      .from("matches")
      .select("user_a, user_b")
      .in("match_type", ["common", "different"])
      .or(`user_a.eq.${myId},user_b.eq.${myId}`),
  ]);
  if (ratings.error || posts.error || mine.error) return { ok: false, error: "매칭 정보를 불러오지 못했어요." };

  const plan = planNextForUser(
    { ratings: ratings.data as { user_id: string; work_id: string; rating: Rating }[], posts: posts.data },
    myId,
    mine.data.map((m) => (m.user_a === myId ? m.user_b : m.user_a)),
  );
  if (!plan) {
    return { ok: false, error: "지금은 더 매칭할 사람이 없어요. 본 작품을 더 등록하면 매칭 상대가 늘어나요." };
  }

  const [profiles, work] = await Promise.all([
    supabase.from("profiles").select("id, nickname").in("id", [plan.user_a, plan.user_b]),
    supabase.from("works").select("title").eq("id", plan.work_id).maybeSingle<{ title: string }>(),
  ]);
  const nickname = (id: string) => profiles.data?.find((p) => p.id === id)?.nickname ?? "이름 없음";
  const ai_summary = await summarizeMatch(plan, {
    title: work.data?.title ?? "작품",
    nicknameA: nickname(plan.user_a),
    nicknameB: nickname(plan.user_b),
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
