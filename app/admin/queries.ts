// 관리자 대시보드 조회 (담당: 준희) — 서버 전용. 서비스 키로 전체 데이터를 읽으므로 먼저 관리자인지 확인한다.
// - 전체 개수: 가입자 · 게시글 · 댓글(삭제된 것 포함) · 채팅 메시지 · 매칭(AI 매칭만)
// - 일별 개수: 최근 DAYS일, 한국 시간 자정 기준
// - 가입자 목록: 가입 이메일 · 닉네임 · 가입 시각 · 온보딩 여부 (최신순)
// 채팅은 개수만 센다. 메시지 내용은 읽지 않는다.
import { requireAdmin } from "@/lib/admin";
import { AI_MATCH_TYPES } from "@/lib/match/daily";
import { createAdminClient } from "@/lib/supabase/admin";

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
    }))
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
}

export async function getDashboard() {
  await requireAdmin();
  const db = createAdminClient();
  const { days, since } = recentDays();

  const [members, posts, comments, messages, matches] = await Promise.all([
    loadMembers(db),
    countTable(db, "posts", since),
    countTable(db, "comments", since),
    countTable(db, "messages", since),
    countTable(db, "matches", since, true),
  ]);

  const metrics: Metric[] = [
    { key: "members", label: "가입자", unit: "명", total: members.length, daily: bucket(days, members.map((m) => m.created_at)) },
    { key: "posts", label: "게시글", unit: "개", total: posts.total, daily: bucket(days, posts.createdAts) },
    { key: "comments", label: "댓글", unit: "개", note: "삭제된 댓글 포함", total: comments.total, daily: bucket(days, comments.createdAts) },
    { key: "messages", label: "채팅 메시지", unit: "개", note: "주고받은 메시지 하나 = 1턴", total: messages.total, daily: bucket(days, messages.createdAts) },
    { key: "matches", label: "AI 매칭", unit: "쌍", note: "오후 6시 자동 매칭만 (직접 대화하기 제외)", total: matches.total, daily: bucket(days, matches.createdAts) },
  ];
  return { metrics, members };
}
