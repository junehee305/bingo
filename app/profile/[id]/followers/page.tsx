import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getCurrentUser } from "../../data";
import FollowList, { FollowListSkeleton } from "../../FollowList";

// 팔로워 목록 (담당: 남길). 프로필의 "팔로워 N"을 누르면 온다. 본문은 app/profile/FollowList.tsx (팔로워 · 팔로잉 같이 씀)
// 주소의 id · 로그인 쿠키는 요청 때 정해지므로 <Suspense> 안에서 읽는다 (cacheComponents 규칙)
export default function FollowersPage({ params }: PageProps<"/profile/[id]/followers">) {
  return (
    <main>
      <Suspense fallback={<FollowListSkeleton />}>
        <FollowersById params={params} />
      </Suspense>
    </main>
  );
}

async function FollowersById({ params }: { params: PageProps<"/profile/[id]/followers">["params"] }) {
  const [{ id }, user] = await Promise.all([params, getCurrentUser()]);
  if (!user) redirect("/login");
  return <FollowList userId={id} kind="followers" />;
}
