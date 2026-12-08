"use server";
// 게시판 저장 · 삭제 (담당: 남길). Server Action: 브라우저 화면에서 부르지만 서버에서 실행된다.
// 본인 확인은 DB 보안 규칙(RLS)이 한 번 더 막아 준다: 글 · 댓글은 author_id = 나 일 때만 저장, 내 댓글만 삭제.
import { refresh, revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import type { Rating } from "@/lib/types";
import { COMMENT_MAX, POST_MAX } from "./limits";

type Result<T = null> = { ok: true; data: T } | { ok: false; error: string };

async function getSupabaseAndMe() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  return { supabase, myId: data?.claims?.sub ?? null };
}

/** 새 글 저장 → 새 글 id를 돌려준다.
 *  평가는 필수이고 posts가 아니라 user_works에 저장한다 (온보딩 · 프로필 · AI 매칭과 같은 곳). 이미 있으면 새 평가로 바꾼다.
 *  hasSpoiler: 글쓴이가 켠 "스포일러 포함" 표시 → posts.has_spoiler (안 넘기면 false) */
export async function createPost(
  workId: string,
  rating: Rating,
  content: string,
  hasSpoiler = false,
): Promise<Result<{ id: string }>> {
  const text = content.trim();
  if (!workId) return { ok: false, error: "작품을 골라 주세요." };
  if (![1, 3, 5].includes(rating)) return { ok: false, error: "작품 평가를 골라 주세요." };
  if (text.length < 1 || text.length > POST_MAX) return { ok: false, error: `감상은 1-${POST_MAX}자로 적어 주세요.` };

  const { supabase, myId } = await getSupabaseAndMe();
  if (!myId) return { ok: false, error: "로그인이 필요해요." };

  const { error: ratingError } = await supabase
    .from("user_works")
    .upsert({ user_id: myId, work_id: workId, rating }, { onConflict: "user_id,work_id" });
  if (ratingError) return { ok: false, error: "평가를 저장하지 못했어요. 잠시 후 다시 시도해 주세요." };

  const { data, error } = await supabase
    .from("posts")
    .insert({ author_id: myId, work_id: workId, content: text, has_spoiler: hasSpoiler === true })
    .select("id")
    .single();
  if (error || !data) return { ok: false, error: "등록하지 못했어요. 잠시 후 다시 시도해 주세요." };
  return { ok: true, data: { id: data.id as string } };
}

/** 댓글 저장 → 화면(댓글 목록 · 댓글 수)을 새로 그린다 */
export async function createComment(postId: string, content: string): Promise<Result> {
  const text = content.trim();
  if (text.length < 1 || text.length > COMMENT_MAX) return { ok: false, error: `댓글은 1-${COMMENT_MAX}자로 적어 주세요.` };

  const { supabase, myId } = await getSupabaseAndMe();
  if (!myId) return { ok: false, error: "로그인이 필요해요." };

  const { error } = await supabase.from("comments").insert({ post_id: postId, author_id: myId, content: text });
  if (error) return { ok: false, error: "댓글을 등록하지 못했어요. 잠시 후 다시 시도해 주세요." };
  refresh();
  return { ok: true, data: null };
}

/** 내 댓글 삭제 (남의 댓글은 DB 보안 규칙이 막아서 지워지지 않는다) */
export async function deleteComment(commentId: string): Promise<Result> {
  const { supabase, myId } = await getSupabaseAndMe();
  if (!myId) return { ok: false, error: "로그인이 필요해요." };

  const { error, count } = await supabase
    .from("comments")
    .delete({ count: "exact" })
    .eq("id", commentId)
    .eq("author_id", myId);
  if (error || count === 0) return { ok: false, error: "댓글을 삭제하지 못했어요." };
  refresh();
  return { ok: true, data: null };
}

/** 작품 즐겨찾기 · 상단 고정 켜고 끄기 (담당: 하연). 내 것만 저장된다 (DB 보안 규칙).
 *  화면은 누르자마자 먼저 바뀌고, 실패하면 화면이 되돌린다. */
export async function setWorkBookmark(
  workId: string,
  field: "is_favorite" | "is_pinned",
  value: boolean,
): Promise<Result> {
  const { supabase, myId } = await getSupabaseAndMe();
  if (!myId) return { ok: false, error: "로그인이 필요해요." };

  // 바꾸는 칸만 보낸다 (다른 칸은 그대로 유지, 처음 저장이면 기본값 false)
  const row: Record<string, string | boolean | null> = { user_id: myId, work_id: workId, [field]: value };
  if (field === "is_pinned") row.pinned_at = value ? new Date().toISOString() : null;
  const { error } = await supabase.from("work_bookmarks").upsert(row, { onConflict: "user_id,work_id" });
  if (error) return { ok: false, error: "저장하지 못했어요. 잠시 후 다시 시도해 주세요." };
  return { ok: true, data: null };
}

/** 내 글 내용 고치기 (하연 추가). 남의 글은 DB 보안 규칙이 막아서 고쳐지지 않는다
 *  hasSpoiler(남길 추가): 넘기면 "스포일러 포함"도 함께 바꾼다. 안 넘기면 그대로 둔다
 *  rating(남길 추가): 글 수정 화면에서 평가를 바꿨으면 user_works에도 저장한다 (새 글 쓰기와 같은 곳). 안 넘기면 그대로 */
export async function updatePost(
  postId: string,
  content: string,
  hasSpoiler?: boolean,
  rating?: { workId: string; rating: Rating },
): Promise<Result> {
  const text = content.trim();
  if (text.length < 1 || text.length > POST_MAX) return { ok: false, error: `감상은 1-${POST_MAX}자로 적어 주세요.` };
  if (rating && ![1, 3, 5].includes(rating.rating)) return { ok: false, error: "작품 평가를 골라 주세요." };

  const { supabase, myId } = await getSupabaseAndMe();
  if (!myId) return { ok: false, error: "로그인이 필요해요." };

  const { error, count } = await supabase
    .from("posts")
    .update(
      typeof hasSpoiler === "boolean" ? { content: text, has_spoiler: hasSpoiler } : { content: text },
      { count: "exact" },
    )
    .eq("id", postId)
    .eq("author_id", myId);
  if (error || count === 0) return { ok: false, error: "글을 고치지 못했어요. 잠시 후 다시 시도해 주세요." };

  if (rating) {
    const { error: ratingError } = await supabase
      .from("user_works")
      .upsert({ user_id: myId, work_id: rating.workId, rating: rating.rating }, { onConflict: "user_id,work_id" });
    if (ratingError) return { ok: false, error: "글은 고쳤지만 평가를 저장하지 못했어요. 잠시 후 다시 시도해 주세요." };
  }

  // 글 수정 화면에서 원래 글로 돌아갔을 때 고친 내용이 보이게, 브라우저에 보관된 화면을 비운다
  revalidatePath(`/board/${postId}`);
  refresh();
  return { ok: true, data: null };
}

/** 내 글 삭제 (하연 추가). 댓글도 함께 지워진다 (DB: comments.post_id on delete cascade) */
export async function deletePost(postId: string): Promise<Result> {
  const { supabase, myId } = await getSupabaseAndMe();
  if (!myId) return { ok: false, error: "로그인이 필요해요." };

  const { error, count } = await supabase
    .from("posts")
    .delete({ count: "exact" })
    .eq("id", postId)
    .eq("author_id", myId);
  if (error || count === 0) return { ok: false, error: "글을 삭제하지 못했어요. 잠시 후 다시 시도해 주세요." };
  return { ok: true, data: null };
}
