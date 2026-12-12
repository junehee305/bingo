"use server";
// 채팅 저장 (담당: 남길). Server Action: 화면에서 부르지만 서버에서 실행된다.
// 본인 확인은 DB 보안 규칙(RLS)이 한 번 더 막아 준다: 내가 포함된 대화방만 만들기, 당사자만 메시지 전송, 내 차단 기록만 쓰기.
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { mailNewChat } from "@/lib/notifications/chatMail";
import type { Message } from "@/lib/types";
import { MESSAGE_MAX } from "./limits";
import { createClient, findDirectMatchId, getMyId, getProfile, isBlocked } from "./queries";

type Result<T = null> = { ok: true; data: T } | { ok: false; error: string };

/** 프로필 "대화하기": 나와 상대의 "프로필에서 대화" 방을 찾고, 없으면 새로 만든다 → 방 id */
export async function openDirectChat(partnerId: string): Promise<Result<{ matchId: string }>> {
  const myId = await getMyId();
  if (!myId) return { ok: false, error: "로그인이 필요해요." };
  if (partnerId === myId) return { ok: false, error: "나와는 대화할 수 없어요." };
  if (!(await getProfile(partnerId))) return { ok: false, error: "없는 사용자예요." };

  // 이미 있으면 그 방 (두 번 눌러도 방이 하나만 생기게)
  const existing = await findDirectMatchId(myId, partnerId);
  if (existing) return { ok: true, data: { matchId: existing } };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("matches")
    .insert({ user_a: myId, user_b: partnerId, match_type: "direct", work_id: null })
    .select("id")
    .single<{ id: string }>();
  if (error || !data) return { ok: false, error: "대화방을 열지 못했어요. 잠시 후 다시 시도해 주세요." };

  // 거의 동시에 두 번 만들어졌으면 가장 먼저 만든 방을 쓴다
  const first = await findDirectMatchId(myId, partnerId);
  return { ok: true, data: { matchId: first ?? data.id } };
}

/** 메시지 보내기. id는 화면에서 미리 만든 것을 그대로 저장한다
 *  → 실시간으로 다시 들어온 내 메시지를 같은 id로 알아보고 두 번 붙지 않게 한다. */
export async function sendMessage(id: string, matchId: string, content: string, partnerInRoom = false): Promise<Result<Message>> {
  const text = content.trim();
  if (text.length < 1 || text.length > MESSAGE_MAX) return { ok: false, error: `메시지는 1-${MESSAGE_MAX}자로 보내 주세요.` };

  const myId = await getMyId();
  if (!myId) return { ok: false, error: "로그인이 필요해요." };

  const supabase = await createClient();
  // 내가 차단한 사람에게는 보낼 수 없다 (화면에서도 입력칸을 숨기지만 한 번 더 막는다)
  const { data: match } = await supabase.from("matches").select("user_a, user_b").eq("id", matchId).maybeSingle<{ user_a: string; user_b: string }>();
  if (!match) return { ok: false, error: "없는 대화방이에요." };
  if (await isBlocked(myId, match.user_a === myId ? match.user_b : match.user_a)) {
    return { ok: false, error: "차단한 사용자에게는 보낼 수 없어요." };
  }

  const columns = "id, match_id, sender_id, content, created_at";
  const { data, error } = await supabase
    .from("messages")
    .insert({ id, match_id: matchId, sender_id: myId, content: text })
    .select(columns)
    .single<Message>();
  if (data) {
    // (준희 추가) 상대에게 새 채팅 메일: 응답을 먼저 보내고 뒤에서 처리 → 보내는 화면이 느려지지 않는다
    // partnerInRoom: 상대가 지금 이 방 화면을 보고 있는지 (ChatRoom의 실시간 presence). 메일 폭탄 방지 규칙은 lib/notifications/chatMail.ts
    after(async () => {
      try {
        await mailNewChat({ matchId, messageId: data.id, senderId: myId, content: data.content, createdAt: data.created_at, partnerInRoom });
      } catch (e) {
        console.error("[chat-mail]", e);
      }
    });
    return { ok: true, data };
  }

  // 다시 보내기인데 사실 지난번에 이미 저장됐던 경우(같은 id): 저장된 것을 그대로 쓴다
  if (error?.code === "23505") {
    const { data: saved } = await supabase.from("messages").select(columns).eq("id", id).maybeSingle<Message>();
    if (saved) return { ok: true, data: saved };
  }
  return { ok: false, error: "보내지 못했어요." };
}

/** 차단하기: user_blocks에 한 줄 추가. 이미 차단 중이면 그대로 성공으로 본다.
 *  상대가 차단 중에 보낸 메시지는 보안 규칙(RLS)이 나에게서 숨기고, 매일 매칭에서도 빠진다 (lib/match/daily.ts) */
export async function blockUser(partnerId: string): Promise<Result> {
  const myId = await getMyId();
  if (!myId) return { ok: false, error: "로그인이 필요해요." };
  if (partnerId === myId) return { ok: false, error: "나는 차단할 수 없어요." };

  const supabase = await createClient();
  const { error } = await supabase.from("user_blocks").insert({ blocker_id: myId, blocked_id: partnerId });
  // 23505: 이미 차단 중 (user_blocks_active_idx). 다른 기기에서 먼저 차단한 경우 등
  if (error && error.code !== "23505") return { ok: false, error: "차단하지 못했어요. 잠시 후 다시 시도해 주세요." };

  // 지금 화면과, 이미 열어 둔 채팅 목록 · 프로필 화면을 새로 그리게 한다
  revalidatePath("/", "layout");
  return { ok: true, data: null };
}

/** 차단 해제: 차단 기록은 지우지 않고 해제 시각만 남긴다 → 차단 중에 온 메시지는 해제 후에도 안 보인다 */
export async function unblockUser(partnerId: string): Promise<Result> {
  const myId = await getMyId();
  if (!myId) return { ok: false, error: "로그인이 필요해요." };

  const supabase = await createClient();
  const { error } = await supabase
    .from("user_blocks")
    .update({ unblocked_at: new Date().toISOString() })
    .eq("blocker_id", myId)
    .eq("blocked_id", partnerId)
    .is("unblocked_at", null);
  if (error) return { ok: false, error: "차단을 해제하지 못했어요. 잠시 후 다시 시도해 주세요." };

  revalidatePath("/", "layout");
  return { ok: true, data: null };
}

/** (하연 추가) 이 대화방을 지금까지 읽음으로 표시 → 채팅 안 읽은 수(하단 탭 배지 · 목록의 빨간 숫자)가 0이 된다.
 *  chat_reads는 보안 규칙상 내 기록만 쓸 수 있다 (supabase/migrations/20261211_hayeon_notifications.sql) */
export async function markChatRead(matchId: string): Promise<Result> {
  const myId = await getMyId();
  if (!myId) return { ok: false, error: "로그인이 필요해요." };
  const supabase = await createClient();
  const { error } = await supabase
    .from("chat_reads")
    .upsert({ user_id: myId, match_id: matchId, last_read_at: new Date().toISOString() }, { onConflict: "user_id,match_id" });
  if (error) return { ok: false, error: "읽음 표시를 하지 못했어요." };
  return { ok: true, data: null };
}
