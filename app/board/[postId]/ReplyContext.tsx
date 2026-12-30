"use client";
// 답글 달기 상태 (담당: 남길). 댓글의 "답글 달기"를 누르면 하단 댓글 입력창(CommentForm)이 그 댓글에 다는 답글 모드가 된다.
// 댓글 목록(서버 화면)과 입력창이 떨어져 있어서, 글 상세 화면(page.tsx)을 ReplyProvider로 감싸 "누구에게 답글 중인지"를 같이 본다.
import { createContext, useContext, useState, type ReactNode } from "react";

/** commentId: "답글 달기"를 누른 댓글 · 답글 (답글이면 서버가 그 원댓글에 붙인다, actions.ts createComment) / nickname: 입력창에 보일 이름 */
export type ReplyTarget = { commentId: string; nickname: string };

const ReplyContext = createContext<{
  target: ReplyTarget | null;
  setTarget: (target: ReplyTarget | null) => void;
} | null>(null);

export function ReplyProvider({ children }: { children: ReactNode }) {
  const [target, setTarget] = useState<ReplyTarget | null>(null);
  return <ReplyContext value={{ target, setTarget }}>{children}</ReplyContext>;
}

export function useReply() {
  const value = useContext(ReplyContext);
  if (!value) throw new Error("useReply는 ReplyProvider 안에서만 쓸 수 있어요");
  return value;
}

/** 댓글 · 답글 아래 "답글 달기" 버튼. 한 번 더 누르면 답글 모드 취소 */
export function ReplyButton({ commentId, nickname }: ReplyTarget) {
  const { target, setTarget } = useReply();
  const active = target?.commentId === commentId;
  return (
    <button
      type="button"
      onClick={() => setTarget(active ? null : { commentId, nickname })}
      aria-pressed={active}
      className={`tap-text text-xs ${active ? "font-semibold text-foreground" : "text-zinc-500"}`}
    >
      답글 달기
    </button>
  );
}
