// 관리자 대시보드 조회 (담당: 준희) — 서버 전용. 서비스 키로 전체 데이터를 읽으므로 먼저 관리자인지 확인한다.
// - 전체 개수: 가입자 · 게시글 · 댓글(삭제된 것 포함) · 채팅 메시지 · 매칭(AI 매칭만)
// - 일별 개수: 최근 DAYS일, 한국 시간 자정 기준
// - 가입자 목록: 가입 이메일 · 닉네임 · 가입 시각 · 온보딩 여부 · 마지막 접속 (최신순)
// - 핵심 지표(NSM · Activation): northStar.ts
// - 재방문: 접속 기록(events의 app_visit, 사람당 1시간에 한 번)으로 계산. 정의는 docs/METRICS.md "재방문 · 리텐션"과 같다
// 채팅은 개수만 센다. 메시지 내용은 읽지 않는다.
import { requireAdmin } from "@/lib/admin";
import { AI_MATCH_TYPES } from "@/lib/match/daily";
import { createAdminClient } from "@/lib/supabase/admin";
import { computeNorthStar } from "./northStar";

/** 그래프에 보여 줄 기간 (오늘 포함) */
export const DAYS = 14;
const DAY_MS = 24 * 60 * 60 * 1000;

export type DailyCount = { day: string; count: number }; // day: "2026-12-12" (한국 날짜)
export type Metric = { key: string; label: string; unit: string; note?: string; total: number; daily: DailyCount[] };
export type Member = {
  id: string;
  email: string | null;
  nickname: string | null;
  onboarded: boolean;
  created_at: string;
  last_sign_in_at: string | null;
  last_visit_at: string | null; // 마지막으로 앱을 연 시각 (접속 기록 기준, 없으면 null)
};

/** 재방문 지표 하나: 분자 / 분모 (분모 0이면 아직 셀 사람이 없음) */
export type Rate = { key: string; label: string; note: string; count: number; of: number };
export type Retention = {
  rates: Rate[];
  testers: number; // 계산 대상 인원
  since: string | null; // 접속 기록이 시작된 날 (이날 이후 가입한 사람만 센다)
  activeDaily: DailyCount[]; // 하루에 앱을 연 사람 수 (팀 · 테스트 계정 제외)
};

type Admin = ReturnType<typeof createAdminClient>;

/** 한국 날짜 "YYYY-MM-DD" */
const kstDay = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul", year: "numeric", month: "2-digit", day: "2-digit" });
function dayKey(iso: string | number) {
  return kstDay.format(new Date(iso));
}

/** 오늘을 포함한 최근 DAYS일의 날짜 목록 (오래된 날 → 오늘)과 첫날 0시(한국)의 시각 */
function recentDays() {
  const today = dayKey(Date.now());
  const todayStart = Date.parse(`${today}T00:00:00+09:00`);
  const days = Array.from({ length: DAYS }, (_, i) => dayKey(todayStart - (DAYS - 1 - i) * DAY_MS + DAY_MS / 2));
  return { days, since: new Date(todayStart - (DAYS - 1) * DAY_MS).toISOString() };
}

function bucket(days: string[], createdAts: string[]): DailyCount[] {
  const counts = new Map(days.map((d) => [d, 0]));
  for (const at of createdAts) {
    const d = dayKey(at);
    if (counts.has(d)) counts.set(d, counts.get(d)! + 1);
  }
  return days.map((day) => ({ day, count: counts.get(day)! }));
}

/** 한 테이블의 전체 개수 + 최근 DAYS일의 created_at 목록 (1000개씩 나눠 읽는다) */
async function countTable(db: Admin, table: string, since: string, onlyAiMatches = false) {
  const total = db.from(table).select("*", { count: "exact", head: true });
  const { count, error } = await (onlyAiMatches ? total.in("match_type", AI_MATCH_TYPES) : total);
  if (error) throw error;

  const createdAts: string[] = [];
  for (let from = 0; ; from += 1000) {
    const query = db.from(table).select("created_at").gte("created_at", since).order("created_at").range(from, from + 999);
    const { data, error: pageError } = await (onlyAiMatches ? query.in("match_type", AI_MATCH_TYPES) : query);
    if (pageError) throw pageError;
    createdAts.push(...data.map((row) => row.created_at as string));
    if (data.length < 1000) break;
  }
  return { total: count ?? 0, createdAts };
}

/** 로그인 계정 전체 (이메일은 auth에만 있다) + 프로필의 닉네임 · 온보딩 여부. 최신 가입순 */
async function loadMembers(db: Admin): Promise<Member[]> {
  const users = [];
  for (let page = 1; ; page++) {
    const { data, error } = await db.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) throw error;
    users.push(...data.users);
    if (data.users.length < 1000) break;
  }

  const { data: profiles, error } = await db.from("profiles").select("id, nickname, onboarded");
  if (error) throw error;
  const byId = new Map(profiles.map((p) => [p.id as string, p]));

  return users
    .map((u) => ({
      id: u.id,
      email: u.email ?? null,
      nickname: (byId.get(u.id)?.nickname as string | null) ?? null,
      onboarded: byId.get(u.id)?.onboarded === true,
      created_at: u.created_at,
      last_sign_in_at: u.last_sign_in_at ?? null,
      last_visit_at: null as string | null,
    }))
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
}

/** 접속 기록 전체 (사람 · 시각). 1000개씩 나눠 읽는다 */
async function loadVisits(db: Admin) {
  const visits: { user_id: string; created_at: string }[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db
      .from("events")
      .select("user_id, created_at")
      .eq("name", "app_visit")
      .not("user_id", "is", null)
      .order("created_at")
      .range(from, from + 999);
    if (error) throw error;
    visits.push(...(data as { user_id: string; created_at: string }[]));
    if (data.length < 1000) break;
  }
  return visits;
}

/** 날짜 "YYYY-MM-DD"에 n일 더하기 */
function addDays(day: string, n: number) {
  return dayKey(Date.parse(`${day}T12:00:00+09:00`) + n * DAY_MS);
}

/**
 * 재방문 지표 (docs/METRICS.md "재방문 · 리텐션"과 같은 정의, 한국 날짜 기준)
 * - 대상: 팀(관리자) · 테스트 계정(@example.com)을 뺀 사람 중, 접속 기록이 쌓이기 시작한 날 이후 가입한 사람
 * - 재방문: 가입한 날 말고 다른 날 한 번이라도 들어옴 (가입한 지 하루 이상 지난 사람만 분모)
 * - Dn: 가입한 날로부터 n일째 되는 날 들어옴 (n일째가 이미 지난 · 오늘인 사람만 분모)
 */
function computeRetention(members: Member[], team: Set<string>, visits: { user_id: string; created_at: string }[], days: string[]): Retention {
  const isTester = (m: Member) => !team.has(m.id) && !(m.email ?? "").endsWith("@example.com");
  const testerIds = new Set(members.filter(isTester).map((m) => m.id));

  // 사람마다 들어온 날짜들
  const visitDays = new Map<string, Set<string>>();
  for (const v of visits) {
    const set = visitDays.get(v.user_id) ?? new Set<string>();
    set.add(dayKey(v.created_at));
    visitDays.set(v.user_id, set);
  }

  const since = visits.length > 0 ? dayKey(visits[0].created_at) : null;
  const today = dayKey(Date.now());
  const testers = since ? members.filter((m) => testerIds.has(m.id) && dayKey(m.created_at) >= since) : [];

  const rate = (key: string, label: string, note: string, n: number | "any"): Rate => {
    let count = 0;
    let of = 0;
    for (const m of testers) {
      const signup = dayKey(m.created_at);
      const seen = visitDays.get(m.id) ?? new Set<string>();
      if (n === "any") {
        if (addDays(signup, 1) > today) continue; // 오늘 가입한 사람은 아직 못 셈
        of++;
        if ([...seen].some((d) => d > signup)) count++;
      } else {
        const target = addDays(signup, n);
        if (target > today) continue;
        of++;
        if (seen.has(target)) count++;
      }
    }
    return { key, label, note, count, of };
  };

  // 하루에 앱을 연 사람 수 (팀 · 테스트 계정 제외, 가입 시기 상관없이)
  const activeByDay = new Map(days.map((d) => [d, new Set<string>()]));
  for (const v of visits) {
    if (!testerIds.has(v.user_id)) continue;
    activeByDay.get(dayKey(v.created_at))?.add(v.user_id);
  }

  return {
    rates: [
      rate("revisit", "재방문", "가입한 날 말고 다른 날 한 번이라도 들어옴 · 목표 50% 이상", "any"),
      rate("d1", "D1", "가입 다음 날 들어옴", 1),
      rate("d3", "D3", "가입 3일째 되는 날 들어옴 · 목표 30% 이상", 3),
      rate("d5", "D5", "가입 5일째 되는 날 들어옴", 5),
    ],
    testers: testers.length,
    since,
    activeDaily: days.map((day) => ({ day, count: activeByDay.get(day)!.size })),
  };
}

export async function getDashboard() {
  await requireAdmin();
  const db = createAdminClient();
  const { days, since } = recentDays();

  const [members, posts, comments, messages, matches, visits, admins] = await Promise.all([
    loadMembers(db),
    countTable(db, "posts", since),
    countTable(db, "comments", since),
    countTable(db, "messages", since),
    countTable(db, "matches", since, true),
    loadVisits(db),
    db.from("admins").select("user_id"),
  ]);
  if (admins.error) throw admins.error;

  // 가입자 목록의 "마지막 접속"
  const lastVisit = new Map<string, string>();
  for (const v of visits) lastVisit.set(v.user_id, v.created_at); // 오래된 순이라 마지막 값이 가장 최근
  for (const m of members) m.last_visit_at = lastVisit.get(m.id) ?? null;

  const team = new Set(admins.data.map((a) => a.user_id as string));
  const retention = computeRetention(members, team, visits, days);
  const dummyIds = new Set(members.filter((m) => (m.email ?? "").endsWith("@example.com")).map((m) => m.id));
  const testerIds = new Set(members.filter((m) => !team.has(m.id) && !dummyIds.has(m.id)).map((m) => m.id));
  const northStar = await computeNorthStar(db, testerIds, dummyIds, new Map(members.map((m) => [m.id, m.created_at])), visits);

  const metrics: Metric[] = [
    { key: "members", label: "가입자", unit: "명", total: members.length, daily: bucket(days, members.map((m) => m.created_at)) },
    { key: "posts", label: "게시글", unit: "개", total: posts.total, daily: bucket(days, posts.createdAts) },
    { key: "comments", label: "댓글", unit: "개", note: "삭제된 댓글 포함", total: comments.total, daily: bucket(days, comments.createdAts) },
    { key: "messages", label: "채팅 메시지", unit: "개", note: "주고받은 메시지 하나 = 1턴", total: messages.total, daily: bucket(days, messages.createdAts) },
    { key: "matches", label: "AI 매칭", unit: "쌍", note: "오후 6시 자동 매칭만 (직접 대화하기 제외)", total: matches.total, daily: bucket(days, matches.createdAts) },
  ];
  return { metrics, members, retention, northStar };
}
