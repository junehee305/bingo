import { Suspense } from "react";
import BackHeader from "@/components/BackHeader";
import { DUMMY_ME_ID } from "@/lib/dummy";
import ProfileView from "../ProfileView";
import ProfileSkeleton from "../ProfileSkeleton";

// 다른 사람 프로필 (담당: 하연). 기능 명세: app/profile/README.md
// 주소의 id는 요청 때 정해지므로 <Suspense> 안에서 읽는다 (cacheComponents 규칙)
export default function ProfilePage({ params }: PageProps<"/profile/[id]">) {
  return (
    <main>
      <BackHeader title="프로필" />
      <Suspense fallback={<ProfileSkeleton />}>
        <ProfileById params={params} />
      </Suspense>
    </main>
  );
}

async function ProfileById({ params }: { params: PageProps<"/profile/[id]">["params"] }) {
  const { id } = await params;
  return <ProfileView userId={id} isMe={id === DUMMY_ME_ID} />;
}
