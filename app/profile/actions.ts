"use server";
// 프로필 서버 기능 (담당: 하연). Server Action: 화면에서 부르지만 서버에서 실행된다.
import { refresh, revalidatePath } from "next/cache";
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

/** (남길 추가) 팔로우 · 언팔로우. 내 팔로우만 저장 · 삭제된다 (DB 보안 규칙: follower_id = 나).
 *  "바꾸기(토글)" 대신 원하는 상태(follow)를 받는다: 빠르게 여러 번 눌러도 마지막에 누른 상태로 맞춰진다.
 *  이미 그 상태면 아무것도 바뀌지 않고 성공으로 본다. 자기 자신은 팔로우할 수 없다 (DB check도 막아 줌).
 *  화면은 누르자마자 먼저 바뀌고(FollowButton), 저장 뒤 화면을 새로 그려 팔로워 수를 맞춘다. 실패하면 원래대로 돌아간다 */
export async function setFollow(userId: string, follow: boolean): Promise<Result> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const myId = data?.claims?.sub;
  if (!myId) return { ok: false, error: "로그인이 필요해요." };
  if (userId === myId) return { ok: false, error: "나 자신은 팔로우할 수 없어요." };

  const { error } = follow
    ? await supabase
        .from("follows")
        .upsert(
          { follower_id: myId, following_id: userId },
          { onConflict: "follower_id,following_id", ignoreDuplicates: true },
        )
    : await supabase.from("follows").delete().eq("follower_id", myId).eq("following_id", userId);
  if (error) return { ok: false, error: "저장하지 못했어요. 잠시 후 다시 시도해 주세요." };

  // 이 사람 · 내 프로필의 팔로워 · 팔로잉 수와 목록을 맞춘다 (지금 화면은 바로, 다른 화면은 다시 들어갈 때)
  revalidatePath("/", "layout");
  refresh();
  return { ok: true };
}
