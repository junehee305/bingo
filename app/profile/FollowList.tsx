// 팔로워 · 팔로잉 목록 화면 본문 (담당: 남길) — /profile/[id]/followers, /profile/[id]/following이 같이 쓴다.
// 로그인 쿠키 · 주소의 id를 읽으므로 부르는 쪽에서 <Suspense>로 감싼다 (cacheComponents 규칙).
// 한 줄: 프로필 사진(40px, 글 작성자 줄과 같은 크기) + 닉네임, 줄 전체를 누르면 그 사람 프로필
import Link from "next/link";
import { notFound } from "next/navigation";
import Avatar from "@/components/Avatar";
import BackHeader from "@/components/BackHeader";
import { AUTHOR_AVATAR_SIZE } from "@/app/board/PostMeta";
import { getFollowList, getProfile } from "./data";

const TITLE = { followers: "팔로워", following: "팔로잉" } as const;
const EMPTY = { followers: "아직 팔로워가 없어요", following: "아직 팔로우한 사람이 없어요" } as const;

export default async function FollowList({ userId, kind }: { userId: string; kind: "followers" | "following" }) {
  // 사람부터 확인: 주소의 id가 없는 사람이거나 모양이 잘못됐으면 목록 조회 전에 404
  const profile = await getProfile(userId);
  if (!profile) notFound();
  const people = await getFollowList(userId, kind);

  const name = profile.nickname ?? "이름 없음";
  return (
    <>
      <BackHeader title={`${name}님의 ${TITLE[kind]}`} />
      {people.length > 0 ? (
        <ul aria-label={`${TITLE[kind]} 목록`}>
          {people.map((person) => (
            <li key={person.id} className="border-b border-zinc-200 dark:border-zinc-800">
              <Link href={`/profile/${person.id}`} className="tap flex items-center gap-2.5 px-4 py-3">
                <Avatar src={person.avatar_url} size={AUTHOR_AVATAR_SIZE} label={person.nickname ?? undefined} />
                <span className="min-w-0 truncate text-sm font-semibold">{person.nickname ?? "이름 없음"}</span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="px-4 py-16 text-center text-sm text-zinc-500">{EMPTY[kind]}</p>
      )}
    </>
  );
}

/** 불러오는 동안 보이는 회색 틀 (위쪽 막대는 제목 없이) */
export function FollowListSkeleton() {
  return (
    <>
      <BackHeader />
      <div className="animate-pulse" aria-busy>
        {[0, 1, 2].map((i) => (
          <div key={i} className="flex items-center gap-2.5 border-b border-zinc-200 px-4 py-3 dark:border-zinc-800">
            <div className="h-10 w-10 rounded-full bg-zinc-200 dark:bg-zinc-800" />
            <div className="h-4 w-1/3 rounded bg-zinc-200 dark:bg-zinc-800" />
          </div>
        ))}
      </div>
    </>
  );
}
