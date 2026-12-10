import { Suspense } from "react";
import { redirect } from "next/navigation";
import BackHeader from "@/components/BackHeader";
import BlockMenu from "@/app/chat/BlockMenu";
import { getProfile, isBlocked } from "@/app/chat/queries";
import { getCurrentUser } from "../data";
import ProfileView from "../ProfileView";
import ProfileSkeleton from "../ProfileSkeleton";

// 다른 사람 프로필 (담당: 하연). 기능 명세: app/profile/README.md
// 주소의 id · 로그인 쿠키는 요청 때 정해지므로 <Suspense> 안에서 읽는다 (cacheComponents 규칙)
// (남길 추가) 위쪽 막대 오른쪽 ⋮: 차단하기 / 차단 해제 (app/chat/BlockMenu). 차단 여부도 요청 때 읽으므로
// 막대를 <Suspense> 안에 두고, 불러오는 동안에는 ⋮ 없는 같은 막대를 보여 준다
export default function ProfilePage({ params }: PageProps<"/profile/[id]">) {
  return (
    <main>
      <Suspense
        fallback={
          <>
            <BackHeader title="프로필" />
            <ProfileSkeleton />
          </>
        }
      >
        <ProfileById params={params} />
      </Suspense>
    </main>
  );
}

async function ProfileById({ params }: { params: PageProps<"/profile/[id]">["params"] }) {
  const [{ id }, user] = await Promise.all([params, getCurrentUser()]);
  if (!user) redirect("/login");

  // 내 프로필이거나 없는 사람이면 ⋮ 없이 (없는 사람은 ProfileView가 404로 보낸다)
  const partner = id === user.id ? null : await getProfile(id);
  const blocked = partner ? await isBlocked(user.id, partner.id) : false;
  return (
    <>
      <BackHeader
        title="프로필"
        right={partner && <BlockMenu partnerId={partner.id} partnerName={partner.nickname ?? "상대"} blocked={blocked} />}
      />
      <ProfileView userId={id} meId={user.id} />
    </>
  );
}
