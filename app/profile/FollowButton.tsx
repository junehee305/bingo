"use client";
// 팔로우 버튼 (담당: 남길). 다른 사람 프로필의 "대화하기" 옆에 놓인다.
// - 팔로우 안 함: 채워진 "팔로우" / 팔로우 중: 테두리만 있는 "팔로잉" (누르면 언팔로우)
// - 높이는 옆의 대화하기 버튼(components/ChatButton, 테두리 없이 py-2.5 = 40px)과 같게: 테두리 1px + py-[9px]
// - 누르자마자 버튼이 먼저 바뀌고(useOptimistic), 서버에 저장한 뒤 화면을 새로 그려 팔로워 수를 맞춘다
//   저장에 실패하면 원래 모양으로 돌아간다 (좋아요 버튼 app/board/LikeButton.tsx와 같은 방식)
import { useOptimistic, useTransition } from "react";
import { setFollow } from "./actions";

export default function FollowButton({ userId, following }: { userId: string; following: boolean }) {
  const [isFollowing, setIsFollowing] = useOptimistic(following);
  const [, startTransition] = useTransition();

  function handleClick() {
    const next = !isFollowing;
    startTransition(async () => {
      setIsFollowing(next);
      await setFollow(userId, next);
    });
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-pressed={isFollowing}
      className={`w-full rounded-lg py-[9px] text-center text-sm font-semibold ${
        isFollowing
          ? "tap border border-zinc-300 dark:border-zinc-700"
          : "tap-fill border border-foreground bg-foreground text-background"
      }`}
    >
      {isFollowing ? "팔로잉" : "팔로우"}
    </button>
  );
}
