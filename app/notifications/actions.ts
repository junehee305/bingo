"use server";
// 알림 읽음 표시 (담당: 하연). 보안 규칙(RLS)이 받는 본인 알림만 바꿀 수 있게 막아 준다.
import { refresh } from "next/cache";
import { createClient } from "@/lib/supabase/server";

type Result = { ok: true } | { ok: false; error: string };

async function getSupabaseAndMe() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  return { supabase, myId: data?.claims?.sub ?? null };
}

/** 알림 하나를 읽음으로 (이미 읽었으면 그대로) */
export async function markRead(id: string): Promise<Result> {
  const { supabase, myId } = await getSupabaseAndMe();
  if (!myId) return { ok: false, error: "로그인이 필요해요." };
  const { error } = await supabase
    .from("notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("id", id)
    .eq("user_id", myId)
    .is("read_at", null);
  if (error) return { ok: false, error: "읽음 표시를 하지 못했어요." };
  return { ok: true };
}

/** 내 알림 전부 읽음으로 */
export async function markAllRead(): Promise<Result> {
  const { supabase, myId } = await getSupabaseAndMe();
  if (!myId) return { ok: false, error: "로그인이 필요해요." };
  const { error } = await supabase
    .from("notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("user_id", myId)
    .is("read_at", null);
  if (error) return { ok: false, error: "읽음 표시를 하지 못했어요." };
  refresh();
  return { ok: true };
}
