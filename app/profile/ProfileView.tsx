// 프로필 화면 본문 (담당: 하연) — /profile, /profile/[id]가 같이 쓴다.
// 서버에서 profiles · user_works+works · posts(남길 담당, 읽기만)를 읽어 보여 준다.
// 로그인 쿠키를 읽으므로 부르는 쪽에서 <Suspense>로 감싼다.
import Link from "next/link";
import { notFound } from "next/navigation";
import ChatButton from "@/components/ChatButton";
import PostCard from "@/components/PostCard";
import TrackEvent from "@/components/TrackEvent";
import { getDummyChatIdWith } from "@/lib/dummy";
import { MyProfilePhoto } from "./AvatarPicker";
import { getFollowStats, getPostsByAuthor, getProfile, getWatched } from "./data";
import FollowButton from "./FollowButton";
import ProfilePhoto from "./ProfilePhoto";
import TmdbAttribution from "./TmdbAttribution";
import WatchedWorks from "./WatchedWorks";

type Props = { userId: string; meId: string };

export default async function ProfileView({ userId, meId }: Props) {
  const isMe = userId === meId;
  const [profile, watched, posts, follow] = await Promise.all([
    getProfile(userId),
    getWatched(userId),
    getPostsByAuthor(userId),
    getFollowStats(userId, meId), // (남길 추가) 팔로워 · 팔로잉 수, 내가 팔로우 중인지
  ]);
  if (!profile) notFound();

  const name = profile.nickname ?? "이름 없음";

  return (
    <>
      {/* (남길 추가) 행동 로그: 다른 사람 프로필을 봄 (lib/events.ts) */}
      {!isMe && <TrackEvent name="profile_viewed" properties={{ profile_id: profile.id }} />}

      {/* 윗부분: 사진 · 닉네임 · 소개글 · 버튼 */}
      <section className="px-4 pt-6 pb-4">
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
          <div className="min-w-0 flex-1">
            <h2 className="line-clamp-2 text-xl leading-snug font-semibold break-words">{name}</h2>
            {/* (남길 변경) 닉네임 아래는 팔로워 · 팔로잉 수 (누르면 목록), 작품 · 게시글 수는 오른쪽 숫자 칸으로 옮김 */}
            <p className="mt-1 text-xs text-zinc-500">
              <Link className="tap-text" href={`/profile/${profile.id}/followers`}>팔로워 {follow.followers}</Link>
              {" · "}
              <Link className="tap-text" href={`/profile/${profile.id}/following`}>팔로잉 {follow.following}</Link>
            </p>
          </div>
          {/* (남길 추가) 오른쪽 빈 곳: 작품 · 게시글 수를 큰 숫자 + 작은 이름표로 (인스타 프로필 숫자 칸처럼).
              dl 규칙상 이름표(dt)를 먼저 쓰고 flex-col-reverse로 숫자를 위에 보인다 */}
          <dl className="flex shrink-0 gap-4 text-center">
            <div className="flex min-w-10 flex-col-reverse">
              <dt className="text-xs text-zinc-500">작품평가</dt>
              <dd className="text-lg leading-6 font-semibold tabular-nums">{watched.length}</dd>
            </div>
            <div className="flex min-w-10 flex-col-reverse">
              <dt className="text-xs text-zinc-500">게시글</dt>
              <dd className="text-lg leading-6 font-semibold tabular-nums">{posts.length}</dd>
            </div>
          </dl>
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
              className="tap relative flex h-9 w-full items-center justify-center rounded-lg border border-zinc-300 text-sm before:absolute before:inset-x-0 before:-inset-y-[5px] font-semibold dark:border-zinc-700"
            >
              프로필 관리
            </Link>
          ) : (
            // 채팅 DB 연결 전이라 대화방 id는 더미 규칙을 쓴다 (남길·준희 작업)
            // (남길 추가) 팔로우 버튼을 왼쪽에 같은 너비 · 높이로
            <div className="flex gap-2">
              <div className="flex-1">
                <FollowButton userId={profile.id} following={follow.followedByMe} />
              </div>
              <div className="flex-1">
                <ChatButton matchId={getDummyChatIdWith(meId, profile.id)} from="profile" />
              </div>
            </div>
          )}
        </div>
      </section>

      {/* 감상한 작품: 책 / 영화·드라마 탭 */}
      <WatchedWorks works={watched} myId={isMe ? meId : undefined} />

      {/* 작성한 게시글 */}
      <section className="border-t-8 border-zinc-100 dark:border-zinc-900" aria-label="작성한 게시글">
        <h3 className="px-4 pt-4 pb-1 text-sm font-semibold">
          {isMe ? "내가 작성한 게시글" : "작성한 게시글"} <span className="text-zinc-500">{posts.length}</span>
        </h3>
        {posts.length > 0 ? (
          posts.map((post) => <PostCard key={post.id} post={post} />)
        ) : (
          <p className="px-4 py-8 text-center text-sm text-zinc-500">아직 작성한 게시글이 없어요</p>
        )}
      </section>

      {/* 앱 정보: TMDB 출처 표시 (내 프로필에만) */}
      {isMe && <TmdbAttribution />}
    </>
  );
}
