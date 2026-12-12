// 관리자끼리 전부 매칭 (담당: 준희, 테스트용) — 서버 전용. 관리자 매칭 화면(app/admin/matches)의 버튼이 부른다.
// - 온보딩을 마친 관리자(admins 테이블)끼리 가능한 모든 쌍을 이번 회차 매칭으로 만든다 (한 사람이 매칭을 여러 개 갖게 된다)
// - 이번 회차에 이미 AI 매칭이 있는 쌍은 건너뛴다 (여러 번 눌러도 겹치지 않는다)
// - 대화거리는 오후 6시 매칭과 같은 방식(summarizeMatch)으로 만들고, 종류는 random으로 저장한다
// - 저장하면 DB 트리거(notify_on_match)가 두 사람에게 "오늘의 매칭이 도착했어요" 알림을 만든다
// 주의: 이번 회차에 매칭을 받은 관리자는 "추가 매칭 돌리기"에서 빠진다 (이미 매칭된 사람으로 본다)
import { createAdminClient } from "@/lib/supabase/admin";
import { AI_MATCH_TYPES } from "./daily";
import type { MatchPlan } from "./engine";
import { summarizeMatch } from "./summary";
import { startOfMatchDayKST } from "./time";

export type AdminPairsResult = {
  count: number;
  matchedUserIds: string[];
  pairs: { a: string; b: string; summary: string }[];
};

export async function pairAllAdmins(): Promise<AdminPairsResult> {
  const db = createAdminClient();
  const [admins, todays] = await Promise.all([
    db.from("admins").select("user_id"),
    db.from("matches").select("user_a, user_b").in("match_type", AI_MATCH_TYPES).gte("created_at", startOfMatchDayKST()),
  ]);
  if (admins.error) throw admins.error;
  if (todays.error) throw todays.error;

  const adminIds = admins.data.map((a) => a.user_id as string);
  const { data: people, error } = await db.from("profiles").select("id, nickname").in("id", adminIds).eq("onboarded", true);
  if (error) throw error;
  const nickname = new Map(people.map((p) => [p.id as string, (p.nickname as string | null) ?? "이름 없음"]));
  const ids = [...nickname.keys()];

  // 아직 이번 회차 매칭이 없는 관리자 쌍
  const done = new Set(todays.data.map((m) => [m.user_a, m.user_b].sort().join("|")));
  const pairs: [string, string][] = [];
  for (let i = 0; i < ids.length; i++)
    for (let j = i + 1; j < ids.length; j++) if (!done.has([ids[i], ids[j]].sort().join("|"))) pairs.push([ids[i], ids[j]]);
  if (pairs.length === 0) return { count: 0, matchedUserIds: [], pairs: [] };

  // 대화거리 재료: 취향 요약(있으면) + 최근 평가한 작품 3개
  const [tastes, ratings] = await Promise.all([
    db.from("taste_profiles").select("user_id, summary").in("user_id", ids),
    db.from("user_works").select("user_id, work:works(title)").in("user_id", ids).not("rating", "is", null).order("created_at", { ascending: false }),
  ]);
  const tasteOf = new Map((tastes.data ?? []).map((t) => [t.user_id as string, t.summary as string]));
  const worksOf = (id: string) =>
    ((ratings.data ?? []) as unknown as { user_id: string; work: { title: string } | null }[])
      .filter((r) => r.user_id === id && r.work)
      .slice(0, 3)
      .map((r) => r.work!.title);

  const rows = await Promise.all(
    pairs.map(async ([a, b]) => {
      const plan: MatchPlan = { user_a: a, user_b: b, work_id: null, match_type: "random", rating_a: null, rating_b: null, score: 0, reasons: ["관리자끼리 테스트 매칭"] };
      const summary = await summarizeMatch(plan, { title: null, tasteA: tasteOf.get(a), tasteB: tasteOf.get(b), worksA: worksOf(a), worksB: worksOf(b) });
      return { user_a: a, user_b: b, work_id: null, match_type: "random", ai_summary: summary };
    }),
  );
  const { error: insertError } = await db.from("matches").insert(rows);
  if (insertError) throw insertError;

  return {
    count: rows.length,
    matchedUserIds: [...new Set(pairs.flat())],
    pairs: rows.map((r) => ({ a: nickname.get(r.user_a)!, b: nickname.get(r.user_b)!, summary: r.ai_summary })),
  };
}
