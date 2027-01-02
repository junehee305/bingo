"use client";
// 내 댓글 삭제 버튼 (담당: 남길). 휴지통 아이콘 → "삭제할까요?" 확인 → deleteComment
// 댓글의 닉네임 · 시간 줄(높이 20px, CommentItem) 오른쪽 끝에 붙는다. 누르는 영역(30px)은 유지하고 위아래 음수 여백으로 줄 높이는 그대로
import { useTransition } from "react";
import { deleteQuestionComment } from "@/app/question/actions";
import { deleteComment } from "../actions";
import type { CommentKind } from "../commentKind";

// (남길 추가) hasReplies: 답글이 달린 댓글이면 "삭제된 댓글"로 남는다고 확인 창에서 알려 준다
// (하연 추가) kind="question": 오늘의 질문 댓글이면 deleteQuestionComment
export default function DeleteCommentButton({
  commentId,
  hasReplies = false,
  kind = "post",
}: {
  commentId: string;
  hasReplies?: boolean;
  kind?: CommentKind;
}) {
  const [deleting, startDelete] = useTransition();

  function handleClick() {
    const message = hasReplies ? "댓글을 삭제할까요?\n답글은 남고, 이 댓글은 '삭제된 댓글'로 보여요." : "댓글을 삭제할까요?";
    if (!window.confirm(message)) return;
    startDelete(async () => {
      const result = kind === "question" ? await deleteQuestionComment(commentId) : await deleteComment(commentId);
      if (!result.ok) window.alert(result.error);
    });
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={deleting}
      aria-label="댓글 삭제"
      className="tap -my-1.5 -mr-1.5 ml-auto shrink-0 rounded-full p-1.5 text-input hover:text-foreground active:text-foreground disabled:opacity-40"
    >
      <svg viewBox="0 0 24 24" width={18} height={18} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3" />
      </svg>
    </button>
  );
}
