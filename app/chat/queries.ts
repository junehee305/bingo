// 채팅 조회 함수 (담당: 남길). 서버(page.tsx)와 Server Action에서 쓴다.
// 보안 규칙(RLS)상 대화 당사자만 matches · messages를 볼 수 있다. 남의 방은 null이 나온다.
import { connection } from "next/server";
import { createClient as createSupabase } from "@/lib/supabase/server";
import type { Match, Message, Profile, Work } from "@/lib/types";
import { MESSAGE_LIMIT } from "./limits";

/** DB 연결. Supabase가 로그인 토큰 만료 확인에 현재 시각(Date.now)을 쓰므로,
 *  connection()으로 "미리 그리기(prerender/prefetch) 말고 실제 요청 때만 실행"이라고 표시한다. */
export async function createClient() {
  await connection();
  return createSupabase();
}

const PROFILE_COLUMNS = "id, nickname, avatar_url, preference, openchat_url, onboarded";
const WORK_COLUMNS = "id, title, creator, type, cover_url";
const MATCH_COLUMNS = "id, user_a, user_b, work_id, match_type, ai_summary, created_at";

/** 지금 로그인한 사람의 id (로그인 안 했으면 null) */
export async function getMyId(): Promise<string | null> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  return data?.claims?.sub ?? null;
}

/** 내가 휴대폰 인증을 했는지. 다른 기기에서 방금 인증한 것도 맞게 나오도록 로그인 토큰이 아니라 Supabase에 직접 묻는다.
 *  메시지 읽기 · 보내기는 DB 보안 규칙도 같은 기준으로 막는다 (20261227_namgil_phone_verify_2_rls.sql) */
export async function isPhoneVerified(): Promise<boolean> {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getUser();
  if (error) throw error;
  return !!data.user.phone && !!data.user.phone_confirmed_at;
}

/** 사람 하나. 없거나 잘못된 id면 null */
export async function getProfile(id: string): Promise<Profile | null> {
  const supabase = await createClient();
  const { data } = await supabase.from("profiles").select(PROFILE_COLUMNS).eq("id", id).maybeSingle<Profile>();
  return data;
}

/** 나와 상대의 "프로필에서 대화" 방(match_type = 'direct', 작품 없음) id. 없으면 null.
 *  AI 매칭 방(common · different)과는 따로 센다: "프로필에서 대화"는 두 사람당 방 하나. */
export async function findDirectMatchId(myId: string, partnerId: string): Promise<string | null> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("matches")
    .select("id")
    .eq("match_type", "direct")
    .is("work_id", null)
    .or(`and(user_a.eq.${myId},user_b.eq.${partnerId}),and(user_a.eq.${partnerId},user_b.eq.${myId})`)
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle<{ id: string }>();
  return data?.id ?? null;
}

/** 내가 지금 차단 중인 사람들의 id (차단 해제한 기록은 빼고).
 *  user_blocks는 보안 규칙상 차단한 본인 기록만 보인다 → 상대는 자기가 차단됐는지 알 수 없다 */
export async function getBlockedIds(myId: string): Promise<Set<string>> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("user_blocks")
    .select("blocked_id")
    .eq("blocker_id", myId)
    .is("unblocked_at", null)
    .overrideTypes<{ blocked_id: string }[], { merge: false }>();
  if (error) throw error;
  return new Set(data.map((row) => row.blocked_id));
}

/** 내가 이 사람을 지금 차단 중인지 */
export async function isBlocked(myId: string, partnerId: string): Promise<boolean> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("user_blocks")
    .select("id")
    .eq("blocker_id", myId)
    .eq("blocked_id", partnerId)
    .is("unblocked_at", null)
    .maybeSingle<{ id: string }>();
  if (error) throw error;
  return !!data;
}

/** 대화방 하나: 방 정보 + 상대 + 연결된 작품 + 최근 메시지 50개(오래된 순) + 내가 상대를 차단 중인지.
 *  없는 방이거나 내가 당사자가 아니면 null.
 *  상대가 차단 중에 보낸 메시지는 보안 규칙(RLS)이 빼고 준다 */
export async function getChat(matchId: string, myId: string) {
  const supabase = await createClient();
  const { data: match } = await supabase
    .from("matches")
    .select(`${MATCH_COLUMNS}, work:works(${WORK_COLUMNS})`)
    .eq("id", matchId)
    .maybeSingle()
    .overrideTypes<Match & { work: Work | null }, { merge: false }>();
  if (!match || (match.user_a !== myId && match.user_b !== myId)) return null;

  const partnerId = match.user_a === myId ? match.user_b : match.user_a;
  const [partner, blocked, { data: recent, error }] = await Promise.all([
    getProfile(partnerId),
    isBlocked(myId, partnerId),
    supabase
      .from("messages")
      .select("id, match_id, sender_id, content, created_at")
      .eq("match_id", matchId)
      .order("created_at", { ascending: false })
      .limit(MESSAGE_LIMIT)
      .overrideTypes<Message[], { merge: false }>(),
  ]);
  if (error) throw error;
  if (!partner) return null;

  const { work, ...rest } = match;
  return { match: rest as Match, partner, work, blocked, messages: [...recent].reverse() };
}

export type ChatListItem = {
  match_id: string;
  match_type: Match["match_type"];
  partner: Profile;
  work: Work | null;
  last_message: Pick<Message, "content" | "sender_id" | "created_at">;
  unread: number; // (하연 추가) 안 읽은 메시지 수 (상대가 보낸 것만)
};

type ChatListRow = Match & {
  a: Profile;
  b: Profile;
  work: Work | null;
  messages: Pick<Message, "content" | "sender_id" | "created_at">[];
};

/** 내 채팅 목록: 내가 포함된 대화방 + 상대 · 작품 · 마지막 메시지, 최근 대화 순.
 *  메시지가 하나도 없는 방은 보이지 않는다 (대화하기만 누르고 나간 방 등).
 *  내가 차단 중인 사람과의 방은 빼고, blocked: true면 그 방들만 (채팅 목록 ⋮ > 차단한 채팅방) */
export async function getChatList(myId: string, { blocked = false } = {}): Promise<ChatListItem[]> {
  const supabase = await createClient();
  const [blockedIds, unreadByMatch, { data, error }] = await Promise.all([
    getBlockedIds(myId),
    getUnreadCounts(),
    supabase
      .from("matches")
      .select(
        `${MATCH_COLUMNS},
        a:profiles!matches_user_a_fkey(${PROFILE_COLUMNS}),
        b:profiles!matches_user_b_fkey(${PROFILE_COLUMNS}),
        work:works(${WORK_COLUMNS}),
        messages(content, sender_id, created_at)`,
      )
      .or(`user_a.eq.${myId},user_b.eq.${myId}`)
      .order("created_at", { referencedTable: "messages", ascending: false })
      .limit(1, { referencedTable: "messages" })
      .overrideTypes<ChatListRow[], { merge: false }>(),
  ]);
  if (error) throw error;

  return data
    .filter((row) => row.messages.length > 0)
    .filter((row) => blockedIds.has(row.user_a === myId ? row.user_b : row.user_a) === blocked)
    .map((row) => ({
      match_id: row.id,
      match_type: row.match_type,
      partner: row.user_a === myId ? row.b : row.a,
      work: row.work,
      last_message: row.messages[0],
      unread: unreadByMatch.get(row.id) ?? 0,
    }))
    .sort((x, y) => y.last_message.created_at.localeCompare(x.last_message.created_at));
}

/** (하연 추가) 내 대화방별 안 읽은 메시지 수 (DB 함수 my_unread_chat_counts, 20261211_hayeon_notifications.sql).
 *  함수가 아직 없거나 실패하면 빈 값 → 숫자만 안 보이고 목록은 그대로 */
export async function getUnreadCounts(): Promise<Map<string, number>> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("my_unread_chat_counts");
  if (error || !data) {
    console.warn("[chat] 안 읽은 수를 불러오지 못했어요:", error?.message);
    return new Map();
  }
  return new Map((data as { match_id: string; unread: number }[]).map((row) => [row.match_id, row.unread]));
}
