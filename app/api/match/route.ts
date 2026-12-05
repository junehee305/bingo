// 하루 1회 AI 매칭 실행 API (담당: 준희). 기능 명세: app/api/match/README.md
// GET /api/match          → 매칭을 계산해서 matches에 저장 (Vercel Cron이 하루 1번 부름)
// GET /api/match?dry=1    → 저장하지 않고 결과만 보기 (알고리즘 실험용)
// 둘 다 헤더 Authorization: Bearer <CRON_SECRET> 가 있어야 한다. 없거나 다르면 401.
//
// 로컬 실험 예시 (터미널, .env.local의 CRON_SECRET 사용):
//   curl -H "Authorization: Bearer $CRON_SECRET" "http://localhost:3000/api/match?dry=1"
import type { NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { planMatches, scoreCandidates, type MatchInput, type MatchPlan } from "@/lib/match/engine";
import { summarizeMatch } from "@/lib/match/summary";
import { daysAgo, startOfTodayKST } from "@/lib/match/time";

/** 같은 쌍을 다시 매칭하지 않는 기간 (일) */
const REMATCH_AFTER_DAYS = 7;

export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return Response.json({ ok: false, error: "CRON_SECRET이 설정되지 않았어요" }, { status: 500 });
  if (request.headers.get("authorization") !== `Bearer ${secret}`) {
    return Response.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }
  const dry = request.nextUrl.searchParams.get("dry") === "1";

  try {
    const supabase = createAdminClient();
    const today = startOfTodayKST();

    // 1. 데이터 읽기 (채팅 messages는 읽지 않는다)
    const [ratings, posts, recent, todays] = await Promise.all([
      supabase.from("user_works").select("user_id, work_id, rating").not("rating", "is", null),
      supabase.from("posts").select("author_id, work_id").not("work_id", "is", null),
      supabase.from("matches").select("user_a, user_b").gte("created_at", daysAgo(REMATCH_AFTER_DAYS)),
      supabase.from("matches").select("user_a, user_b").in("match_type", ["common", "different"]).gte("created_at", today),
    ]);
    for (const r of [ratings, posts, recent, todays]) if (r.error) throw r.error;

    // 2~3. 후보 · 점수 · 고르기
    const input: MatchInput = {
      ratings: ratings.data!,
      posts: posts.data!,
      recentMatches: recent.data!,
      matchedToday: todays.data!.flatMap((m) => [m.user_a, m.user_b]),
    };
    const plans = planMatches(input);

    // 4. 요약 (닉네임 · 작품 제목 필요)
    const userIds = [...new Set(plans.flatMap((p) => [p.user_a, p.user_b]))];
    const workIds = [...new Set(plans.map((p) => p.work_id))];
    const [profiles, works] = await Promise.all([
      supabase.from("profiles").select("id, nickname").in("id", userIds),
      supabase.from("works").select("id, title").in("id", workIds),
    ]);
    if (profiles.error) throw profiles.error;
    if (works.error) throw works.error;
    const nickname = new Map(profiles.data.map((p) => [p.id as string, (p.nickname as string | null) ?? "이름 없음"]));
    const title = new Map(works.data.map((w) => [w.id as string, w.title as string]));

    const rows = await Promise.all(
      plans.map(async (p) => ({
        plan: p,
        ai_summary: await summarizeMatch(p, {
          title: title.get(p.work_id) ?? "작품",
          nicknameA: nickname.get(p.user_a) ?? "이름 없음",
          nicknameB: nickname.get(p.user_b) ?? "이름 없음",
        }),
      })),
    );

    // dry run: 저장하지 않고 누가 누구랑 왜 매칭되는지 보여 준다
    if (dry) {
      return Response.json({
        ok: true,
        dry: true,
        count: rows.length,
        stats: {
          ratedUsers: new Set(input.ratings.map((r) => r.user_id)).size,
          ratings: input.ratings.length,
          candidatePairs: scoreCandidates(input).length,
          candidatePairsIgnoringRecent: scoreCandidates({ ...input, recentMatches: [] }).length,
          recentMatchedPairs: input.recentMatches.length,
          matchedTodayUsers: new Set(input.matchedToday).size,
        },
        matches: rows.map(({ plan, ai_summary }) => describe(plan, ai_summary, nickname, title)),
      });
    }

    // 5. 저장
    if (rows.length > 0) {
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
    return Response.json({ ok: true, created: rows.length });
  } catch (e) {
    console.error("[api/match]", e);
    return Response.json({ ok: false, error: e instanceof Error ? e.message : "매칭 실패" }, { status: 500 });
  }
}

function describe(plan: MatchPlan, summary: string, nickname: Map<string, string>, title: Map<string, string>) {
  return {
    a: nickname.get(plan.user_a),
    b: nickname.get(plan.user_b),
    work: title.get(plan.work_id),
    type: plan.match_type,
    score: plan.score,
    reasons: plan.reasons,
    summary,
  };
}
