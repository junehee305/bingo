"use client";
// 내 댓글 삭제 버튼 (담당: 남길). 휴지통 아이콘 → "삭제할까요?" 확인 → deleteComment
import { useTransition } from "react";
import { deleteComment } from "../actions";

export default function DeleteCommentButton({ commentId }: { commentId: string }) {
  const [deleting, startDelete] = useTransition();

  function handleClick() {
    if (!window.confirm("댓글을 삭제할까요?")) return;
    startDelete(async () => {
      const result = await deleteComment(commentId);
      if (!result.ok) window.alert(result.error);
    });
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={deleting}
      aria-label="댓글 삭제"
      className="shrink-0 self-start rounded-full p-1.5 text-zinc-400 hover:text-red-600 disabled:opacity-30"
    >
      <svg viewBox="0 0 24 24" width={18} height={18} fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3" />
      </svg>
    </button>
  );
}
