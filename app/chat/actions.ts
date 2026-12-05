"use server";
// 채팅 저장 (담당: 남길). Server Action: 화면에서 부르지만 서버에서 실행된다.
// 본인 확인은 DB 보안 규칙(RLS)이 한 번 더 막아 준다: 내가 포함된 대화방만 만들기, 당사자만 메시지 전송.
import type { Message } from "@/lib/types";
import { MESSAGE_MAX } from "./limits";
import { createClient, findDirectMatchId, getMyId, getProfile } from "./queries";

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
export async function sendMessage(id: string, matchId: string, content: string): Promise<Result<Message>> {
  const text = content.trim();
  if (text.length < 1 || text.length > MESSAGE_MAX) return { ok: false, error: `메시지는 1-${MESSAGE_MAX}자로 보내 주세요.` };

  const myId = await getMyId();
  if (!myId) return { ok: false, error: "로그인이 필요해요." };

  const supabase = await createClient();
  const columns = "id, match_id, sender_id, content, created_at";
  const { data, error } = await supabase
    .from("messages")
    .insert({ id, match_id: matchId, sender_id: myId, content: text })
    .select(columns)
    .single<Message>();
  if (data) return { ok: true, data };

  // 다시 보내기인데 사실 지난번에 이미 저장됐던 경우(같은 id): 저장된 것을 그대로 쓴다
  if (error?.code === "23505") {
    const { data: saved } = await supabase.from("messages").select(columns).eq("id", id).maybeSingle<Message>();
    if (saved) return { ok: true, data: saved };
  }
  return { ok: false, error: "보내지 못했어요." };
}
