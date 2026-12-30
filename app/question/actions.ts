"use server";
// 오늘의 질문 댓글 저장 · 삭제 · 좋아요 (담당: 하연). app/board/actions.ts의 댓글 함수들과 같은 방식.
// 본인 확인은 DB 보안 규칙(RLS)이 한 번 더 막아 준다: 내 댓글만 저장 · 삭제, 내 좋아요만 누르기 · 취소
import { refresh, revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { COMMENT_MAX } from "@/app/board/limits";

type Result = { ok: true; data: null } | { ok: false; error: string };

/** 홈 질문 탭 · 질문 화면이 다시 들어갈 때 새 내용으로 */
function revalidateQuestion() {
  revalidatePath("/", "layout");
}

async function getSupabaseAndMe() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  return { supabase, myId: data?.claims?.sub ?? null };
}

/** 질문 댓글 저장. parentId: 답글이면 "답글 달기"를 누른 댓글 (답글은 한 단계만이라 답글의 답글은 원댓글에 붙인다) */
export async function createQuestionComment(
  questionId: string,
  content: string,
  hasSpoiler = false,
  parentId: string | null = null,
): Promise<Result> {
  const text = content.trim();
  if (text.length < 1 || text.length > COMMENT_MAX) return { ok: false, error: `댓글은 1-${COMMENT_MAX}자로 적어 주세요.` };

  const { supabase, myId } = await getSupabaseAndMe();
  if (!myId) return { ok: false, error: "로그인이 필요해요." };

  let parent_id: string | null = null;
  if (parentId) {
    const { data: target } = await supabase
      .from("daily_question_comments")
      .select("id, parent_id, deleted_at")
      .eq("id", parentId)
      .eq("question_id", questionId)
      .maybeSingle()
      .overrideTypes<{ id: string; parent_id: string | null; deleted_at: string | null }, { merge: false }>();
    if (!target || target.deleted_at) return { ok: false, error: "답글을 달 댓글이 삭제됐어요." };
    parent_id = target.parent_id ?? target.id;
  }

  const { error } = await supabase
    .from("daily_question_comments")
    .insert({ question_id: questionId, author_id: myId, content: text, has_spoiler: hasSpoiler === true, parent_id });
  if (error) return { ok: false, error: "댓글을 등록하지 못했어요. 지난 질문이 지워졌을 수도 있어요." };
  revalidateQuestion();
  refresh();
  return { ok: true, data: null };
}

/** 내 질문 댓글 삭제 (DB 함수 delete_question_comment: 답글 있으면 "삭제된 댓글"로, 없으면 완전히 삭제) */
export async function deleteQuestionComment(commentId: string): Promise<Result> {
  const { supabase, myId } = await getSupabaseAndMe();
  if (!myId) return { ok: false, error: "로그인이 필요해요." };

  const { data, error } = await supabase.rpc("delete_question_comment", { target_id: commentId });
  if (error || data !== true) return { ok: false, error: "댓글을 삭제하지 못했어요." };
  revalidateQuestion();
  refresh();
  return { ok: true, data: null };
}

/** 질문 댓글 좋아요 누르기 · 취소 (원하는 상태를 받는다, setCommentLike와 같은 방식) */
export async function setQuestionCommentLike(commentId: string, liked: boolean): Promise<Result> {
  const { supabase, myId } = await getSupabaseAndMe();
  if (!myId) return { ok: false, error: "로그인이 필요해요." };

  const { error } = liked
    ? await supabase
        .from("daily_question_comment_likes")
        .upsert({ comment_id: commentId, user_id: myId }, { onConflict: "comment_id,user_id", ignoreDuplicates: true })
    : await supabase.from("daily_question_comment_likes").delete().eq("comment_id", commentId).eq("user_id", myId);
  if (error) return { ok: false, error: "좋아요를 저장하지 못했어요. 잠시 후 다시 시도해 주세요." };
  revalidateQuestion();
  refresh();
  return { ok: true, data: null };
}
