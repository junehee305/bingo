// 관리자 매칭 조회 (담당: 준희) — 서버 전용. 서비스 키로 모든 사람의 매칭을 읽으므로 먼저 관리자인지 확인한다.
// 채팅은 개수만 센다. 메시지 내용은 읽지 않는다.
import { requireAdmin } from "@/lib/admin";
import { AI_MATCH_TYPES } from "@/lib/match/daily";
import { DAY_MS, matchDayKey, matchDayStart, startOfMatchDayKST } from "@/lib/match/time";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Match } from "@/lib/types";

type Person = { id: string; nickname: string | null };
export type AdminMatch = Pick<Match, "id" | "match_type" | "ai_summary" | "created_at"> & {
  a: Person;
  b: Person;
  work: { id: string; title: string } | null;
  message_count: number;
};

/** 하루(오후 6시 ~ 다음 날 오후 6시) 동안 만든 AI 매칭. day가 없거나 잘못됐거나 미래면 가장 최근 회차 */
export async function getMatchesOfDay(day?: string) {
  await requireAdmin();

  const latest = Date.parse(startOfMatchDayKST());
  const asked = day ? matchDayStart(day) : null;
  const start = asked !== null && asked < latest ? asked : latest;

  const { data, error } = await createAdminClient()
    .from("matches")
    .select(
      `id, match_type, ai_summary, created_at,
      a:profiles!matches_user_a_fkey(id, nickname),
      b:profiles!matches_user_b_fkey(id, nickname),
      work:works(id, title),
      messages(count)`,
    )
    .in("match_type", AI_MATCH_TYPES)
    .gte("created_at", new Date(start).toISOString())
    .lt("created_at", new Date(start + DAY_MS).toISOString())
    .order("created_at", { ascending: false })
    .overrideTypes<(Omit<AdminMatch, "message_count"> & { messages: { count: number }[] })[], { merge: false }>();
  if (error) throw error;

  // 매칭 현황: 이 회차에 매칭이 없는 사람 (매칭을 켠 사람만, 닉네임순)
  const matched = new Set(data.flatMap((m) => [m.a.id, m.b.id]));
  const { data: people, error: peopleError } = await createAdminClient()
    .from("profiles")
    .select("id, nickname")
    .eq("match_active", true)
    .order("nickname")
    .overrideTypes<Person[], { merge: false }>();
  if (peopleError) throw peopleError;

  return {
    unmatched: people.filter((p) => !matched.has(p.id)),
    matchedPeople: matched.size,
    day: matchDayKey(start),
    prevDay: matchDayKey(start - DAY_MS),
    nextDay: start < latest ? matchDayKey(start + DAY_MS) : null,
    matches: data.map(({ messages, ...m }): AdminMatch => ({ ...m, message_count: messages[0]?.count ?? 0 })),
  };
}
