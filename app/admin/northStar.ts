// 관리자 대시보드 "핵심 지표" 계산 (담당: 준희, 12/28) — 서버 전용. queries.ts의 getDashboard가 부른다.
// 정의는 docs/METRICS.md "핵심 지표 (NSM · Activation)"와 같다.
//
// NSM: 주간 교류한 사용자 수 = WAU × 참여율 × 교류 성공률
//   - WAU: 그 주에 앱을 연 사람 (접속 기록 app_visit, 로그인한 기록만)
//   - 참여: WAU 중 그 주에 글을 썼거나 AI 매칭을 받은 사람 → 참여율 = 참여 / WAU
//   - 교류 성공: 참여한 사람 중 그 주에 교류가 있었던 사람 → 교류 성공률 = 교류 성공 / 참여
// 교류(0/1) = 셋 중 하나라도 (남 = 나 말고 다른 사람. 팀(관리자)은 상대로는 센다, 테스트 계정 @example.com은 안 센다)
//   세는 사람(분자 · 분모)은 팀 · 테스트 계정을 뺀다. 상대가 팀이어도 그 사람이 겪은 교류는 진짜라서 센다
//   ① 내 글에 남이 댓글을 담  ② 남의 글에 내가 댓글을 담  ③ 한 채팅방에서 대화가 3턴 이상
//   턴: 같은 사람이 연달아 보낸 메시지는 한 턴. A→B→A부터 3턴 (안녕하세요-안녕하세요 2턴은 제외)
//   3턴째 메시지부터 그 방의 두 사람 모두 교류한 것으로 본다 (그 주에 3턴 이후 메시지가 오갔으면 그 주 교류)
// Activation rate = 가입 후 3일(72시간) 안에 교류한 사람 / 가입한 지 3일이 지난 사람
// 주는 월요일 0시 ~ 일요일 24시 (한국 시간). 팀(관리자) · 테스트 계정(@example.com)은 뺀다.
// 채팅은 보낸 사람 · 시각만 읽는다. 메시지 내용은 읽지 않는다.
import { AI_MATCH_TYPES } from "@/lib/match/daily";
import type { createAdminClient } from "@/lib/supabase/admin";

type Admin = ReturnType<typeof createAdminClient>;

const DAY_MS = 24 * 60 * 60 * 1000;
const ACTIVATION_MS = 3 * DAY_MS;
/** 몇 주를 보여 줄지 (이번 주 포함) */
export const WEEKS = 4;

export type WeekRow = {
  start: string; // 그 주 월요일 "YYYY-MM-DD"
  current: boolean; // 이번 주 (아직 진행 중)
  wau: number;
  participants: number;
  byPost: number; // 참여 중 글을 쓴 사람
  byMatch: number; // 참여 중 AI 매칭을 받은 사람
  interacted: number; // = NSM
  byCommentReceived: number;
  byCommentGiven: number;
  byChat: number;
};

export type Activation = {
  count: number;
  of: number;
  byCommentReceived: number;
  byCommentGiven: number;
  byChat: number;
  waiting: number; // 가입한 지 아직 3일이 안 지난 사람 (분모에서 빠짐)
};

/** 새로 심은 로그 (12/28부터 쌓임). 최근 7일 */
export type NewLogs = {
  since: string | null; // 가장 오래된 새 로그 시각 (없으면 null)
  anonVisitors: number; // 로그인 안 하고 들어온 브라우저 수
  anonLaterLoggedIn: number; // 그중 나중에 로그인한 브라우저 수
  loginPrompts: number;
  loginPromptsByTrigger: { trigger: string; count: number }[];
  onboardingCompleted: number;
  matchStarted: number;
  matchStopped: number;
};

export type NorthStar = { weeks: WeekRow[]; activation: Activation; newLogs: NewLogs; since: string | null };

type Kind = "commentReceived" | "commentGiven" | "chat";
type Moment = { at: number; kind: Kind };

/** 1000줄씩 나눠 끝까지 읽기 (시간순). events만 이름 · 시작 시각으로 거른다 */
async function loadAll<T>(db: Admin, table: string, columns: string, events?: { names: string[]; since: string }): Promise<T[]> {
  const rows: T[] = [];
  for (let from = 0; ; from += 1000) {
    const base = db.from(table).select(columns);
    const query = events ? base.in("name", events.names).gte("created_at", events.since) : base;
    const { data, error } = await query.order("created_at").range(from, from + 999);
    if (error) throw error;
    rows.push(...(data as T[]));
    if (data.length < 1000) break;
  }
  return rows;
}

const kstDay = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul", year: "numeric", month: "2-digit", day: "2-digit" });
const dayKey = (t: string | number) => kstDay.format(new Date(t));
const dayStart = (day: string) => Date.parse(`${day}T00:00:00+09:00`);

/** 그 시각이 속한 주의 월요일 "YYYY-MM-DD" (한국 시간) */
function weekOf(t: string | number) {
  const day = dayKey(t);
  const dow = new Date(`${day}T12:00:00+09:00`).getUTCDay(); // 0 = 일요일
  return dayKey(dayStart(day) - ((dow + 6) % 7) * DAY_MS + DAY_MS / 2);
}

type Visit = { user_id: string; created_at: string };

/** testerIds: 세는 사람 (팀 · 테스트 계정 뺌), dummyIds: 상대로도 안 세는 테스트 계정(@example.com) */
export async function computeNorthStar(
  db: Admin,
  testerIds: Set<string>,
  dummyIds: Set<string>,
  signups: Map<string, string>,
  visits: Visit[],
): Promise<NorthStar> {
  const since7d = new Date(Date.now() - 7 * DAY_MS).toISOString();
  const [posts, comments, matches, messages, logs] = await Promise.all([
    loadAll<{ id: string; author_id: string; created_at: string }>(db, "posts", "id, author_id, created_at"),
    loadAll<{ post_id: string; author_id: string; created_at: string }>(db, "comments", "post_id, author_id, created_at"),
    loadAll<{ id: string; user_a: string; user_b: string; match_type: string; created_at: string }>(
      db,
      "matches",
      "id, user_a, user_b, match_type, created_at",
    ),
    loadAll<{ match_id: string; sender_id: string; created_at: string }>(db, "messages", "match_id, sender_id, created_at"),
    loadAll<{ user_id: string | null; name: string; properties: Record<string, unknown>; created_at: string }>(
      db,
      "events",
      "user_id, name, properties, created_at",
      { names: ["app_visit", "login_prompt_shown", "onboarding_completed", "match_started", "match_stopped"], since: since7d },
    ),
  ]);

  const isTester = (id: string) => testerIds.has(id);
  const isRealPerson = (id: string) => !dummyIds.has(id);

  // 사람마다 교류한 순간들
  const moments = new Map<string, Moment[]>();
  const add = (id: string, at: string, kind: Kind) => {
    if (!isTester(id)) return;
    const list = moments.get(id) ?? [];
    list.push({ at: Date.parse(at), kind });
    moments.set(id, list);
  };

  // ①② 댓글: 글쓴이와 댓글 단 사람이 다르고, 둘 다 테스트 계정이 아닐 때 (add가 세는 사람만 남긴다)
  const postAuthor = new Map(posts.map((p) => [p.id, p.author_id]));
  for (const c of comments) {
    const author = postAuthor.get(c.post_id);
    if (!author || author === c.author_id || !isRealPerson(author) || !isRealPerson(c.author_id)) continue;
    add(author, c.created_at, "commentReceived");
    add(c.author_id, c.created_at, "commentGiven");
  }

  // ③ 채팅 3턴 이상: 두 사람 모두 테스트 계정이 아닌 방만
  const matchById = new Map(matches.map((m) => [m.id, m]));
  const byRoom = new Map<string, typeof messages>();
  for (const msg of messages) {
    const list = byRoom.get(msg.match_id) ?? [];
    list.push(msg);
    byRoom.set(msg.match_id, list);
  }
  for (const [roomId, list] of byRoom) {
    const room = matchById.get(roomId);
    if (!room || !isRealPerson(room.user_a) || !isRealPerson(room.user_b)) continue;
    let turns = 0;
    let last: string | null = null;
    for (const msg of list) {
      // 시간순 (created_at으로 읽음)
      if (msg.sender_id !== last) turns++;
      last = msg.sender_id;
      if (turns >= 3) {
        add(room.user_a, msg.created_at, "chat");
        add(room.user_b, msg.created_at, "chat");
      }
    }
  }

  // 주별
  const thisWeek = weekOf(Date.now());
  const weekStarts = Array.from({ length: WEEKS }, (_, i) => dayKey(dayStart(thisWeek) - (WEEKS - 1 - i) * 7 * DAY_MS + DAY_MS / 2));
  const perWeek = (pairs: [string, string][]) => {
    const map = new Map(weekStarts.map((w) => [w, new Set<string>()]));
    for (const [id, at] of pairs) if (isTester(id)) map.get(weekOf(at))?.add(id);
    return map;
  };
  const wauBy = perWeek(visits.map((v) => [v.user_id, v.created_at]));
  const postBy = perWeek(posts.map((p) => [p.author_id, p.created_at]));
  const aiMatches = matches.filter((m) => (AI_MATCH_TYPES as readonly string[]).includes(m.match_type));
  const matchBy = perWeek(aiMatches.flatMap((m) => [[m.user_a, m.created_at] as [string, string], [m.user_b, m.created_at] as [string, string]]));
  const kindBy = (kind: Kind) =>
    perWeek([...moments].flatMap(([id, list]) => list.filter((m) => m.kind === kind).map((m) => [id, new Date(m.at).toISOString()] as [string, string])));
  const receivedBy = kindBy("commentReceived");
  const givenBy = kindBy("commentGiven");
  const chatBy = kindBy("chat");

  const weeks: WeekRow[] = weekStarts.map((w) => {
    const wau = wauBy.get(w)!;
    const participants = [...wau].filter((id) => postBy.get(w)!.has(id) || matchBy.get(w)!.has(id));
    const interacted = participants.filter((id) => receivedBy.get(w)!.has(id) || givenBy.get(w)!.has(id) || chatBy.get(w)!.has(id));
    return {
      start: w,
      current: w === thisWeek,
      wau: wau.size,
      participants: participants.length,
      byPost: participants.filter((id) => postBy.get(w)!.has(id)).length,
      byMatch: participants.filter((id) => matchBy.get(w)!.has(id)).length,
      interacted: interacted.length,
      byCommentReceived: interacted.filter((id) => receivedBy.get(w)!.has(id)).length,
      byCommentGiven: interacted.filter((id) => givenBy.get(w)!.has(id)).length,
      byChat: interacted.filter((id) => chatBy.get(w)!.has(id)).length,
    };
  });

  // Activation: 가입 후 72시간 안에 교류
  const activation: Activation = { count: 0, of: 0, byCommentReceived: 0, byCommentGiven: 0, byChat: 0, waiting: 0 };
  for (const [id, createdAt] of signups) {
    if (!isTester(id)) continue;
    const start = Date.parse(createdAt);
    if (start + ACTIVATION_MS > Date.now()) {
      activation.waiting++;
      continue;
    }
    activation.of++;
    const early = (moments.get(id) ?? []).filter((m) => m.at >= start && m.at <= start + ACTIVATION_MS);
    if (early.length === 0) continue;
    activation.count++;
    if (early.some((m) => m.kind === "commentReceived")) activation.byCommentReceived++;
    if (early.some((m) => m.kind === "commentGiven")) activation.byCommentGiven++;
    if (early.some((m) => m.kind === "chat")) activation.byChat++;
  }

  // 새로 심은 로그 (최근 7일). 팀 · 테스트 계정 기록은 빼고, 로그인 안 한 기록은 모두 센다
  const anonOf = (e: (typeof logs)[number]) => (typeof e.properties?.anon_id === "string" ? e.properties.anon_id : null);
  const counted = logs.filter((e) => e.user_id === null || isTester(e.user_id));
  const anonVisitors = new Set(counted.filter((e) => e.name === "app_visit" && e.user_id === null).map(anonOf).filter(Boolean));
  const loggedInAnon = new Set(logs.filter((e) => e.user_id !== null).map(anonOf).filter(Boolean));
  const prompts = counted.filter((e) => e.name === "login_prompt_shown");
  const triggerCounts = new Map<string, number>();
  for (const e of prompts) {
    const t = String(e.properties?.trigger ?? "?");
    triggerCounts.set(t, (triggerCounts.get(t) ?? 0) + 1);
  }
  const newNames = new Set(["login_prompt_shown", "onboarding_completed", "match_started", "match_stopped"]);
  const firstNew = logs.find((e) => newNames.has(e.name) || (e.name === "app_visit" && e.user_id === null));
  const newLogs: NewLogs = {
    since: firstNew?.created_at ?? null,
    anonVisitors: anonVisitors.size,
    anonLaterLoggedIn: [...anonVisitors].filter((id) => loggedInAnon.has(id)).length,
    loginPrompts: prompts.length,
    loginPromptsByTrigger: [...triggerCounts].map(([trigger, count]) => ({ trigger, count })).sort((a, b) => b.count - a.count),
    onboardingCompleted: counted.filter((e) => e.name === "onboarding_completed").length,
    matchStarted: counted.filter((e) => e.name === "match_started").length,
    matchStopped: counted.filter((e) => e.name === "match_stopped").length,
  };

  return { weeks, activation, newLogs, since: visits.length > 0 ? dayKey(visits[0].created_at) : null };
}
