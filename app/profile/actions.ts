"use server";
// 프로필 서버 기능 (담당: 하연). Server Action: 화면에서 부르지만 서버에서 실행된다.
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

type Result = { ok: true } | { ok: false; error: string };

/** 회원 탈퇴: 지금 로그인한 계정을 지운다.
 *  계정(auth.users)이 지워지면 DB가 profiles · 감상한 작품 · 게시글 · 댓글 · 매칭 · 채팅 · 즐겨찾기를 함께 지운다 (on delete cascade).
 *  누구를 지울지는 브라우저가 보낸 값이 아니라 서버가 확인한 로그인 정보로만 정한다. */
export async function deleteAccount(): Promise<Result> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "로그인이 필요해요." };

  try {
    const { error } = await createAdminClient().auth.admin.deleteUser(user.id);
    if (error) throw error;
  } catch (e) {
    console.error(e);
    return { ok: false, error: "탈퇴하지 못했어요. 다시 시도해 주세요" };
  }

  // 브라우저에 남은 로그인 쿠키 지우기 (계정은 이미 지워졌으니 실패해도 넘어간다)
  await supabase.auth.signOut().catch(() => {});
  return { ok: true };
}
