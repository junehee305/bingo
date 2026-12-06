// 프로필 화면 본문 (담당: 하연) — /profile, /profile/[id]가 같이 쓴다.
// 서버에서 profiles · user_works+works · posts(남길 담당, 읽기만)를 읽어 보여 준다.
// 로그인 쿠키를 읽으므로 부르는 쪽에서 <Suspense>로 감싼다.
import Link from "next/link";
import { notFound } from "next/navigation";
import ChatButton from "@/components/ChatButton";
import PostCard from "@/components/PostCard";
import { getDummyChatIdWith } from "@/lib/dummy";
import { MyProfilePhoto } from "./AvatarPicker";
import { getPostsByAuthor, getProfile, getWatched } from "./data";
import ProfilePhoto from "./ProfilePhoto";
import TmdbAttribution from "./TmdbAttribution";
import WatchedWorks from "./WatchedWorks";

type Props = { userId: string; meId: string };

export default async function ProfileView({ userId, meId }: Props) {
  const isMe = userId === meId;
  const [profile, watched, posts] = await Promise.all([
    getProfile(userId),
    getWatched(userId),
    getPostsByAuthor(userId),
  ]);
  if (!profile) notFound();

  const name = profile.nickname ?? "이름 없음";

  return (
    <>
      {/* 윗부분: 사진 · 닉네임 · 소개글 · 버튼 */}
      <section className="px-4 pt-6 pb-5">
        <div className="flex items-center gap-4">
          {isMe ? (
            <MyProfilePhoto
              userId={profile.id}
              avatarUrl={profile.avatar_url}
              nickname={profile.nickname}
              works={watched}
            />
          ) : (
            <ProfilePhoto src={profile.avatar_url} size={64} label={name} />
          )}
          <div className="min-w-0">
            <h2 className="truncate text-xl font-bold">{name}</h2>
            <p className="mt-0.5 text-xs text-zinc-500">
              감상한 작품 {watched.length} · 작성한 게시글 {posts.length}
            </p>
          </div>
        </div>

        {profile.preference ? (
          <p className="mt-4 text-sm leading-relaxed break-words text-zinc-700 dark:text-zinc-300">
            {profile.preference}
          </p>
        ) : (
          isMe && (
            <p className="mt-4 text-sm text-zinc-500">
              아직 취향 소개가 없어요.
            </p>
          )
        )}

        <div className="mt-4">
          {isMe ? (
            <Link
              href="/profile/edit"
              className="block w-full rounded-lg border border-zinc-300 py-2.5 text-center text-sm font-semibold dark:border-zinc-700"
            >
              프로필 관리
            </Link>
          ) : (
            // 채팅 DB 연결 전이라 대화방 id는 더미 규칙을 쓴다 (남길·준희 작업)
            <ChatButton matchId={getDummyChatIdWith(meId, profile.id)} />
          )}
        </div>
      </section>

      {/* 감상한 작품: 책 / 영화·드라마 탭 */}
      <WatchedWorks works={watched} myId={isMe ? meId : undefined} />

      {/* 작성한 게시글 */}
      <section className="mt-2 border-t-8 border-zinc-100 dark:border-zinc-900" aria-label="작성한 게시글">
        <h3 className="px-4 pt-4 pb-1 text-sm font-semibold">
          {isMe ? "내가 작성한 게시글" : "작성한 게시글"} <span className="text-zinc-500">{posts.length}</span>
        </h3>
        {posts.length > 0 ? (
          posts.map((post) => <PostCard key={post.id} post={post} />)
        ) : (
          <p className="px-4 py-10 text-center text-sm text-zinc-500">아직 작성한 게시글이 없어요</p>
        )}
      </section>

      {/* 앱 정보: TMDB 출처 표시 (내 프로필에만) */}
      {isMe && <TmdbAttribution />}
    </>
  );
}
