"use client";
// 글 좋아요 하트 버튼 (담당: 남길). 글 카드(components/PostCard)와 글 상세가 같이 쓴다.
// - 누르자마자 하트 · 숫자가 먼저 바뀌고(useOptimistic), 서버에 저장한 뒤 화면을 새로 그려 실제 숫자로 맞춘다
//   저장에 실패하면 원래 모양으로 돌아간다 (Next 문서: guides/interactive-apps "useOptimistic")
// - 서버에는 "바꾸기"가 아니라 원하는 상태를 보낸다(setPostLike): 빠르게 여러 번 눌러도 마지막 상태로 맞춰진다
// - 글 카드는 본문 전체가 글 상세 링크라서, 버튼을 링크 위(z-10)에 올려 하트를 눌러도 글로 넘어가지 않게 한다
import { useOptimistic, useTransition } from "react";
import { setPostLike } from "./actions";

type Props = {
  postId: string;
  liked: boolean;
  count: number;
  /** sm: 글 카드 (댓글 수와 같은 작은 글씨) / md: 글 상세 */
  size?: "sm" | "md";
};

export default function LikeButton({ postId, liked, count, size = "sm" }: Props) {
  const [state, setState] = useOptimistic({ liked, count });
  const [, startTransition] = useTransition();

  function handleClick() {
    const next = !state.liked;
    startTransition(async () => {
      setState({ liked: next, count: Math.max(0, state.count + (next ? 1 : -1)) });
      await setPostLike(postId, next);
    });
  }

  const icon = size === "sm" ? "h-4 w-4" : "h-5 w-5";
  const text = size === "sm" ? "text-xs" : "text-sm";

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-pressed={state.liked}
      aria-label={state.liked ? `좋아요 취소 (${state.count})` : `좋아요 (${state.count})`}
      className={`relative z-10 -my-1 -ml-1 flex items-center gap-1 rounded p-1 ${text} ${
        state.liked ? "text-red-500" : "text-zinc-500"
      }`}
    >
      <svg
        viewBox="0 0 24 24"
        className={`${icon} shrink-0`}
        fill={state.liked ? "currentColor" : "none"}
        stroke="currentColor"
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden
      >
        <path d="M19 14c1.5-1.5 3-3.3 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.8 0-3 .5-4.5 2-1.5-1.5-2.7-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4 3 5.5l7 7Z" />
      </svg>
      <span className="tabular-nums">{state.count}</span>
    </button>
  );
}
