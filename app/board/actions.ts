"use server";
// 게시판 저장 · 삭제 (담당: 남길). Server Action: 브라우저 화면에서 부르지만 서버에서 실행된다.
// 본인 확인은 DB 보안 규칙(RLS)이 한 번 더 막아 준다: 글 · 댓글은 author_id = 나 일 때만 저장, 내 댓글만 삭제.
import { refresh, revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import type { Rating } from "@/lib/types";
import { COMMENT_MAX, POST_MAX } from "./limits";
import { isWriteQuestion } from "./questions";

type Result<T = null> = { ok: true; data: T } | { ok: false; error: string };

/** 글 · 댓글이 바뀌면 그 글이 보이는 모든 화면(홈 피드, 게시판 작품 그리드, 작품별 게시판, 글 상세, 프로필)을 새로 받게 한다.
 *  Server Action 안에서 부르면 지금 보고 있는 화면은 바로 다시 그려지고, 전에 봤던 화면(숨겨 둔 화면 포함)은
 *  다시 들어갈 때 새로 받아온다 (Next 문서: revalidatePath). → 글을 올리고 뒤로 가면 새로고침 없이 새 글이 보인다 */
function revalidateBoard() {
  revalidatePath("/", "layout");
}

async function getSupabaseAndMe() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  return { supabase, myId: data?.claims?.sub ?? null };
}

/** 새 글 저장 → 새 글 id를 돌려준다.
 *  평가는 필수이고 posts가 아니라 user_works에 저장한다 (온보딩 · 프로필 · AI 매칭과 같은 곳). 이미 있으면 새 평가로 바꾼다.
 *  hasSpoiler: 글쓴이가 켠 "스포일러 포함" 표시 → posts.has_spoiler (안 넘기면 false)
 *  question: 글쓴이가 고른 질문 → posts.question (안 골랐으면 null). 질문 목록(questions.ts)에 있는 것만 받는다 */
export async function createPost(
  workId: string,
  rating: Rating,
  content: string,
  hasSpoiler = false,
  question: string | null = null,
): Promise<Result<{ id: string }>> {
  const text = content.trim();
  if (!workId) return { ok: false, error: "작품을 골라 주세요." };
  if (![1, 3, 5].includes(rating)) return { ok: false, error: "작품 평가를 골라 주세요." };
  if (text.length < 1 || text.length > POST_MAX) return { ok: false, error: `감상은 1-${POST_MAX}자로 적어 주세요.` };
  if (question !== null && !isWriteQuestion(question)) return { ok: false, error: "질문을 다시 골라 주세요." };

  const { supabase, myId } = await getSupabaseAndMe();
  if (!myId) return { ok: false, error: "로그인이 필요해요." };

  const { error: ratingError } = await supabase
    .from("user_works")
    .upsert({ user_id: myId, work_id: workId, rating }, { onConflict: "user_id,work_id" });
  if (ratingError) return { ok: false, error: "평가를 저장하지 못했어요. 잠시 후 다시 시도해 주세요." };

  const { data, error } = await supabase
    .from("posts")
    .insert({ author_id: myId, work_id: workId, content: text, has_spoiler: hasSpoiler === true, question })
    .select("id")
    .single();
  if (error || !data) return { ok: false, error: "등록하지 못했어요. 잠시 후 다시 시도해 주세요." };
  revalidateBoard();
  return { ok: true, data: { id: data.id as string } };
}

/** 댓글 저장 → 화면(댓글 목록 · 댓글 수)을 새로 그린다
 *  parentId(남길 추가): 답글이면 "답글 달기"를 누른 댓글 id. 답글은 한 단계만이라 답글에 단 답글은 그 원댓글에 붙인다.
 *  누른 댓글이 지워졌으면(없거나 "삭제된 댓글") 답글을 달 수 없다. "삭제된 댓글"에 남은 답글에는 달 수 있다 */
export async function createComment(
  postId: string,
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
      .from("comments")
      .select("id, parent_id, deleted_at")
      .eq("id", parentId)
      .eq("post_id", postId)
      .maybeSingle()
      .overrideTypes<{ id: string; parent_id: string | null; deleted_at: string | null }, { merge: false }>();
    if (!target || target.deleted_at) return { ok: false, error: "답글을 달 댓글이 삭제됐어요." };
    parent_id = target.parent_id ?? target.id;
  }

  // (하연 추가) has_spoiler: 스포일러 포함 댓글이면 다른 사람에게 흐리게 가려진다 (CommentItem)
  const { error } = await supabase
    .from("comments")
    .insert({ post_id: postId, author_id: myId, content: text, has_spoiler: hasSpoiler === true, parent_id });
  if (error) return { ok: false, error: "댓글을 등록하지 못했어요. 잠시 후 다시 시도해 주세요." };
  revalidateBoard(); // 다른 화면 글 카드의 댓글 수도 맞추기
  refresh();
  return { ok: true, data: null };
}

/** 내 댓글 삭제. (남길 변경) DB 함수 delete_comment로 지운다:
 *  답글이 달린 댓글은 줄을 남기고 "삭제된 댓글이에요"로 바꾸고(남의 답글은 그대로), 답글이 없으면 완전히 지운다.
 *  내 댓글이 아니면 함수가 false를 돌려줘서 지워지지 않는다 */
export async function deleteComment(commentId: string): Promise<Result> {
  const { supabase, myId } = await getSupabaseAndMe();
  if (!myId) return { ok: false, error: "로그인이 필요해요." };

  const { data, error } = await supabase.rpc("delete_comment", { target_id: commentId });
  if (error || data !== true) return { ok: false, error: "댓글을 삭제하지 못했어요." };
  revalidateBoard();
  refresh();
  return { ok: true, data: null };
}

/** 글 좋아요 누르기 · 취소 (남길 추가). 내 좋아요만 저장 · 삭제된다 (DB 보안 규칙).
 *  "바꾸기(토글)" 대신 원하는 상태(liked)를 받는다: 빠르게 여러 번 눌러도 마지막에 누른 상태로 맞춰진다.
 *  이미 그 상태면 아무것도 바뀌지 않고 성공으로 본다 (두 번 누르기 · 다른 화면에서 이미 누른 경우).
 *  화면은 누르자마자 먼저 바뀌고(LikeButton), 저장 뒤 화면을 새로 그려 실제 숫자로 맞춘다. 실패하면 원래대로 돌아간다 */
export async function setPostLike(postId: string, liked: boolean): Promise<Result> {
  const { supabase, myId } = await getSupabaseAndMe();
  if (!myId) return { ok: false, error: "로그인이 필요해요." };

  const { error } = liked
    ? await supabase
        .from("post_likes")
        .upsert({ post_id: postId, user_id: myId }, { onConflict: "post_id,user_id", ignoreDuplicates: true })
    : await supabase.from("post_likes").delete().eq("post_id", postId).eq("user_id", myId);
  if (error) return { ok: false, error: "좋아요를 저장하지 못했어요. 잠시 후 다시 시도해 주세요." };
  revalidateBoard(); // 다른 화면 글 카드의 좋아요도 맞추기
  refresh();
  return { ok: true, data: null };
}

/** (하연 추가) 글을 읽었다고 기록 → post_reads (다시 읽으면 read_at만 갱신).
 *  홈 "추천" 탭 · 작품별 게시판에서 안 읽은 글을 위로 올리는 데 쓴다 (queries.ts rankPosts).
 *  글 상세 화면이 보일 때 MarkRead.tsx가 부른다. 기록은 부가 기능이라 실패해도 조용히 넘어가고,
 *  글 상세를 열 때마다 다른 화면을 다시 받지 않도록 revalidate하지 않는다 (홈은 새로고침 · 당겨서 새로고침 때 반영) */
export async function markPostRead(postId: string): Promise<void> {
  const { supabase, myId } = await getSupabaseAndMe();
  if (!myId || !postId) return;
  await supabase
    .from("post_reads")
    .upsert({ post_id: postId, user_id: myId, read_at: new Date().toISOString() }, { onConflict: "user_id,post_id" });
}

/** 댓글 · 답글 좋아요 누르기 · 취소 (남길 추가). 글 좋아요(setPostLike)와 같은 방식.
 *  댓글 좋아요는 글 상세에만 보이지만, 숨겨 둔 다른 글 상세 화면도 맞추려고 똑같이 전체를 새로 받게 한다 */
export async function setCommentLike(commentId: string, liked: boolean): Promise<Result> {
  const { supabase, myId } = await getSupabaseAndMe();
  if (!myId) return { ok: false, error: "로그인이 필요해요." };

  const { error } = liked
    ? await supabase
        .from("comment_likes")
        .upsert({ comment_id: commentId, user_id: myId }, { onConflict: "comment_id,user_id", ignoreDuplicates: true })
    : await supabase.from("comment_likes").delete().eq("comment_id", commentId).eq("user_id", myId);
  if (error) return { ok: false, error: "좋아요를 저장하지 못했어요. 잠시 후 다시 시도해 주세요." };
  revalidateBoard();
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
 *  rating(남길 추가): 글 수정 화면에서 평가를 바꿨으면 user_works에도 저장한다 (새 글 쓰기와 같은 곳). 안 넘기면 그대로
 *  question(남길 추가): 질문을 바꿨으면 새 질문, 뗐으면 null. 안 넘기면 그대로 (목록에서 빠진 예전 질문도 유지된다) */
export async function updatePost(
  postId: string,
  content: string,
  hasSpoiler?: boolean,
  rating?: { workId: string; rating: Rating },
  question?: string | null,
): Promise<Result> {
  const text = content.trim();
  if (text.length < 1 || text.length > POST_MAX) return { ok: false, error: `감상은 1-${POST_MAX}자로 적어 주세요.` };
  if (rating && ![1, 3, 5].includes(rating.rating)) return { ok: false, error: "작품 평가를 골라 주세요." };
  if (question != null && !isWriteQuestion(question)) return { ok: false, error: "질문을 다시 골라 주세요." };

  const { supabase, myId } = await getSupabaseAndMe();
  if (!myId) return { ok: false, error: "로그인이 필요해요." };

  const { error, count } = await supabase
    .from("posts")
    .update(
      {
        content: text,
        ...(typeof hasSpoiler === "boolean" && { has_spoiler: hasSpoiler }),
        ...(question !== undefined && { question }),
      },
      { count: "exact" },
    )
    .eq("id", postId)
    .eq("author_id", myId);
  if (error || count === 0) return { ok: false, error: "글을 고치지 못했어요. 잠시 후 다시 시도해 주세요." };

  // 글 수정 화면에서 원래 글로 돌아갔을 때 고친 내용이 보이게, 브라우저에 보관된 화면을 비운다 (글 목록 카드 포함)
  // 평가 저장이 실패해도 글은 이미 고쳐졌으므로 여기서 먼저 부른다
  revalidateBoard();

  if (rating) {
    const { error: ratingError } = await supabase
      .from("user_works")
      .upsert({ user_id: myId, work_id: rating.workId, rating: rating.rating }, { onConflict: "user_id,work_id" });
    if (ratingError) return { ok: false, error: "글은 고쳤지만 평가를 저장하지 못했어요. 잠시 후 다시 시도해 주세요." };
  }

  refresh();
  return { ok: true, data: null };
}

/** 내 글 삭제 (하연 추가). 댓글도 함께 지워진다 (DB: comments.post_id on delete cascade)
 *  (남길 변경) 화면 이동은 글 상세(PostBody)가 이 글을 열기 전 화면으로 돌아가는 방식으로 하고,
 *  목록 새로 받기(refreshBoardLists)는 그 화면을 떠난 뒤에 부른다.
 *  여기서 바로 revalidateBoard를 부르면 지금 보고 있는 지운 글 화면이 먼저 다시 그려져 "없는 글"이 잠깐 보이기 때문 */
export async function deletePost(postId: string, alsoDeleteRating = false): Promise<Result<{ ratingFailed: boolean }>> {
  const { supabase, myId } = await getSupabaseAndMe();
  if (!myId) return { ok: false, error: "로그인이 필요해요." };

  const { data, error } = await supabase
    .from("posts")
    .delete()
    .eq("id", postId)
    .eq("author_id", myId)
    .select("work_id")
    .overrideTypes<{ work_id: string | null }[], { merge: false }>();
  if (error || !data || data.length === 0) return { ok: false, error: "글을 삭제하지 못했어요. 잠시 후 다시 시도해 주세요." };

  // (남길 추가) 삭제 확인 창에서 "평가도 같이 삭제하기"를 체크했으면 이 작품의 내 평가(user_works 한 줄)도 지운다.
  // 프로필 "본 작품"에서도 빠진다. 글은 이미 지웠으므로 평가만 실패하면 ratingFailed로 알려 준다
  const workId = data[0].work_id;
  if (alsoDeleteRating && workId) {
    const { error: ratingError } = await supabase.from("user_works").delete().eq("user_id", myId).eq("work_id", workId);
    if (ratingError) return { ok: true, data: { ratingFailed: true } };
  }
  return { ok: true, data: { ratingFailed: false } };
}

/** 글을 지운 뒤 돌아간 화면과 다른 목록들을 새로 받게 한다 (글 상세 PostBody가 화면을 떠난 뒤에 부른다).
 *  지금 보고 있는 화면은 바로 다시 그려지고, 다른 화면은 다시 들어갈 때 새로 받는다. 데이터를 바꾸지 않아 누가 불러도 안전 */
export async function refreshBoardLists(): Promise<void> {
  revalidateBoard();
}
