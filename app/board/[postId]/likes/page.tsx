import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import Avatar from "@/components/Avatar";
import BackHeader from "@/components/BackHeader";
import { AUTHOR_AVATAR_SIZE } from "../../PostMeta";
import { getLikers, getPost } from "../../queries";

export const metadata: Metadata = { title: "좋아요 · BINGO" };

// 좋아요 누른 사람 목록 (준희 추가). 글 카드 · 글 상세의 좋아요 숫자를 누르면 온다 (app/board/LikeButton.tsx)
// 모양은 팔로워 목록(app/profile/FollowList.tsx)과 같다: 프로필 사진 + 닉네임, 줄 전체를 누르면 그 사람 프로필
// 주소의 postId · 로그인 쿠키는 요청 때 정해지므로 <Suspense> 안에서 읽는다 (cacheComponents 규칙)
export default function LikesPage({ params }: PageProps<"/board/[postId]/likes">) {
  return (
    <main>
      <BackHeader title="좋아요" />
      <Suspense fallback={<LikesSkeleton />}>
        <Likes params={params} />
      </Suspense>
    </main>
  );
}

async function Likes({ params }: { params: PageProps<"/board/[postId]/likes">["params"] }) {
  const { postId } = await params;
  // 글부터 확인: 없는 글이거나 주소가 잘못됐으면 404
  if (!(await getPost(postId))) notFound();
  const people = await getLikers(postId);

  if (people.length === 0) {
    return <p className="px-4 py-16 text-center text-sm text-zinc-500">아직 좋아요를 누른 사람이 없어요</p>;
  }

  return (
    <ul aria-label="좋아요 누른 사람">
      {people.map((person) => (
        <li key={person.id} className="border-b border-zinc-200 dark:border-zinc-800">
          <Link href={`/profile/${person.id}`} className="tap flex items-center gap-2.5 px-4 py-3">
            <Avatar src={person.avatar_url} size={AUTHOR_AVATAR_SIZE} label={person.nickname ?? undefined} />
            <span className="min-w-0 truncate text-sm font-semibold">{person.nickname ?? "이름 없음"}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

function LikesSkeleton() {
  return (
    <div className="animate-pulse" aria-busy>
      {[0, 1, 2].map((i) => (
        <div key={i} className="flex items-center gap-2.5 border-b border-zinc-200 px-4 py-3 dark:border-zinc-800">
          <div className="h-10 w-10 rounded-full bg-zinc-200 dark:bg-zinc-800" />
          <div className="h-4 w-1/3 rounded bg-zinc-200 dark:bg-zinc-800" />
        </div>
      ))}
    </div>
  );
}
