// 관리자 확인 (담당: 준희) — 서버 전용. admins 테이블에 있는 사람만 관리자다.
// /admin 화면과 관리자용 Server Action은 하나하나 모두 이 함수로 확인한다.
// (proxy.ts도 먼저 막지만, 서비스 키로 전체 데이터를 다루므로 여기서 한 번 더 확인한다)
import { cache } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";

/** 로그인한 사람이 관리자면 그 사람 id, 아니면 null. 확인에 실패해도 null (막는 쪽이 안전) */
export const getAdminId = cache(async (): Promise<string | null> => {
  await connection();
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const myId = claims?.claims?.sub;
  if (!myId) return null;

  const { data, error } = await supabase.from("admins").select("user_id").eq("user_id", myId).maybeSingle();
  if (error) {
    console.warn("[admin] 관리자 확인 실패:", error.message);
    return null;
  }
  return data ? myId : null;
});

/** 화면용: 관리자가 아니면 "없는 페이지"로 보낸다 */
export async function requireAdmin(): Promise<string> {
  const id = await getAdminId();
  if (!id) notFound();
  return id;
}
