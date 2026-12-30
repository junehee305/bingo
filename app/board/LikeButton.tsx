"use client";
// 좋아요 하트 버튼 (담당: 남길). 하트 모양 · 누르기는 LikeHeart 하나를 글(LikeButton)과 댓글(CommentLikeButton)이 같이 쓴다.
// LikeButton은 글 카드(components/PostCard)와 글 상세, CommentLikeButton은 글 상세의 댓글 · 답글 아래에서 쓴다.
// - 누르자마자 하트 · 숫자가 먼저 바뀌고(useOptimistic), 서버에 저장한 뒤 화면을 새로 그려 실제 숫자로 맞춘다
//   저장에 실패하면 원래 모양으로 돌아간다 (Next 문서: guides/interactive-apps "useOptimistic")
// - 서버에는 "바꾸기"가 아니라 원하는 상태를 보낸다(setPostLike, setCommentLike): 빠르게 여러 번 눌러도 마지막 상태로 맞춰진다
// - 글 카드는 본문 전체가 글 상세 링크라서, 버튼을 링크 위(z-10)에 올려 하트를 눌러도 글로 넘어가지 않게 한다
// - (준희 12/28) 로그인 안 한 사람이 누르면 로그인 화면으로 (lib/loginGate.ts). 돌아오면 다시 누르면 된다
// - (준희 추가) 하트 옆에 최근에 좋아요 누른 사람 프로필 아이콘(최대 3개)을 겹쳐 보여 주고, 누르면 좋아요 누른 사람 목록(/board/[postId]/likes)
import { useOptimistic, useTransition } from "react";
import Link from "next/link";
import Avatar from "@/components/Avatar";
import { ensureMember } from "@/lib/loginGate";
import type { Profile } from "@/lib/types";
import { setQuestionCommentLike } from "@/app/question/actions";
import { setCommentLike, setPostLike } from "./actions";
import type { CommentKind } from "./commentKind";

type HeartProps = {
  liked: boolean;
  count: number;
  /** sm: 글 카드 · 댓글 (작은 글씨) / md: 글 상세 */
  size?: "sm" | "md";
};

type Props = HeartProps & {
  postId: string;
  /** 최근에 좋아요 누른 사람 (최대 3명). 없으면 아이콘을 안 그린다 */
  likers?: Pick<Profile, "id" | "nickname" | "avatar_url">[];
};

/** 하트 + 숫자. save: 원하는 상태(누름 true / 취소 false)를 서버에 저장하는 함수 */
function LikeHeart({ liked, count, size = "sm", save }: HeartProps & { save: (liked: boolean) => Promise<unknown> }) {
  const [state, setState] = useOptimistic({ liked, count });
  const [, startTransition] = useTransition();

  async function handleClick() {
    if (!(await ensureMember("like"))) return;
    const next = !state.liked;
    startTransition(async () => {
      setState({ liked: next, count: Math.max(0, state.count + (next ? 1 : -1)) });
      await save(next);
    });
  }

  const icon = size === "sm" ? "h-4 w-4" : "h-5 w-5";
  const text = size === "sm" ? "text-xs" : "text-sm";

  return (
    <button
      type="button"
      onClick={() => void handleClick()}
      aria-pressed={state.liked}
      aria-label={state.liked ? `좋아요 취소 (${state.count})` : `좋아요 (${state.count})`}
      className={`tap relative z-10 -my-1 -ml-1 flex items-center gap-1 rounded p-1 ${text} ${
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

/** 댓글 · 답글 좋아요 */
// (하연 추가) kind="question": 오늘의 질문 댓글이면 setQuestionCommentLike
export function CommentLikeButton({
  commentId,
  liked,
  count,
  kind = "post",
}: {
  commentId: string;
  liked: boolean;
  count: number;
  kind?: CommentKind;
}) {
  const save = kind === "question" ? setQuestionCommentLike : setCommentLike;
  return <LikeHeart liked={liked} count={count} save={(next) => save(commentId, next)} />;
}

/** 글 좋아요 (+ 최근에 누른 사람 아이콘) */
export default function LikeButton({ postId, liked, count, size = "sm", likers = [] }: Props) {
  const face = size === "sm" ? 18 : 22;

  return (
    <span className="flex items-center gap-1">
      <LikeHeart liked={liked} count={count} size={size} save={(next) => setPostLike(postId, next)} />
      {/* 좋아요 누른 사람 아이콘: 누르면 목록 (글 카드에서도 글로 넘어가지 않게 링크 위 z-10) */}
      {likers.length > 0 && (
        <Link
          href={`/board/${postId}/likes`}
          aria-label="좋아요 누른 사람 보기"
          className="tap-dim relative z-10 -my-1 flex items-center rounded p-1"
        >
          {likers.map((person, i) => (
            <span key={person.id} className={`rounded-full ring-2 ring-background ${i > 0 ? "-ml-1.5" : ""}`}>
              <Avatar src={person.avatar_url} size={face} label={person.nickname ?? undefined} />
            </span>
          ))}
        </Link>
      )}
    </span>
  );
}
