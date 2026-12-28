"use server";
// 매칭 켜고 끄기 (담당: 준희). 켜기는 매칭 설정 화면(app/match/start/MatchSetupFlow.tsx)이 저장하면서 같이 한다.
// 내 프로필만 바뀐다 (DB 보안 규칙 profiles_update_own).
import { refresh } from "next/cache";
import { createClient } from "@/lib/supabase/server";

/** 매칭 중지: 다음 오후 6시 매칭부터 빠진다. 이미 받은 매칭 · 채팅방은 그대로 */
export async function stopMatching(): Promise<{ ok: boolean; error?: string }> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const myId = data?.claims?.sub;
  if (!myId) return { ok: false, error: "로그인이 필요해요." };
  const { error } = await supabase.from("profiles").update({ match_active: false }).eq("id", myId);
  if (error) return { ok: false, error: "매칭을 중지하지 못했어요. 잠시 후 다시 시도해 주세요." };
  refresh();
  return { ok: true };
}
