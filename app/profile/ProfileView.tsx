// 프로필 화면 본문 (담당: 하연) — /profile, /profile/[id]가 같이 쓴다.
// 지금은 lib/dummy.ts 더미 데이터. DB 연결 시 getDummy… 함수를 Supabase 조회로 바꾼다. (app/profile/README.md)
import { notFound } from "next/navigation";
import Avatar from "@/components/Avatar";
import ChatButton from "@/components/ChatButton";
import PostCard from "@/components/PostCard";
import { DUMMY_ME_ID, getDummyChatIdWith, getDummyPostsByAuthor, getDummyProfile, getDummyWatched } from "@/lib/dummy";
import WatchedWorks from "./WatchedWorks";

type Props = { userId: string; isMe: boolean };

export default function ProfileView({ userId, isMe }: Props) {
  const profile = getDummyProfile(userId);
  if (!profile) notFound();

  const watched = getDummyWatched(userId);
  const posts = getDummyPostsByAuthor(userId);

  return (
    <>
      {/* 윗부분: 아이콘 · 닉네임 · 소개글 · 버튼 */}
      <section className="px-4 pt-6 pb-5">
        <div className="flex items-center gap-4">
          <Avatar size={64} label={profile.nickname ?? undefined} />
          <div className="min-w-0">
            <h2 className="truncate text-xl font-bold">{profile.nickname ?? "이름 없음"}</h2>
            <p className="mt-0.5 text-xs text-zinc-500">
              본 작품 {watched.length} · 쓴 글 {posts.length}
            </p>
          </div>
        </div>
        {profile.preference && (
          <p className="mt-4 text-sm leading-relaxed text-zinc-700 dark:text-zinc-300">
            {profile.preference}
          </p>
        )}
        <div className="mt-4">
          {isMe ? (
            <button
              type="button"
              disabled
              className="w-full rounded-lg border border-zinc-300 py-2.5 text-sm font-semibold disabled:opacity-60 dark:border-zinc-700"
              title="아직 준비 중이에요"
            >
              프로필 수정 (준비 중)
            </button>
          ) : (
            <ChatButton matchId={getDummyChatIdWith(DUMMY_ME_ID, profile.id)} />
          )}
        </div>
      </section>

      {/* 본 작품: 책 / 영화·드라마 탭 */}
      <WatchedWorks works={watched} />

      {/* 쓴 글 */}
      <section className="mt-2 border-t-8 border-zinc-100 dark:border-zinc-900" aria-label="쓴 글">
        <h3 className="px-4 pt-4 pb-1 text-sm font-semibold">
          {isMe ? "내가 쓴 글" : "쓴 글"} <span className="text-zinc-500">{posts.length}</span>
        </h3>
        {posts.length > 0 ? (
          posts.map((post) => <PostCard key={post.id} post={post} />)
        ) : (
          <p className="px-4 py-10 text-center text-sm text-zinc-500">아직 쓴 글이 없어요.</p>
        )}
      </section>
    </>
  );
}
