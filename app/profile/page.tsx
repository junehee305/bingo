import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import LogoutButton from "@/components/LogoutButton";
import { getCurrentUser } from "./data";
import ProfileSkeleton from "./ProfileSkeleton";
import ProfileView from "./ProfileView";

export const metadata: Metadata = { title: "내 프로필 · BINGO" };

// 내 프로필 (담당: 하연). 기능 명세: app/profile/README.md
// 로그인 쿠키를 읽으므로 <Suspense> 안에서 내 id를 확인한다 (cacheComponents 규칙).
export default function MyProfilePage() {
  return (
    <main>
      <header className="sticky top-0 z-10 flex items-center justify-between border-b border-zinc-200 bg-background/95 py-2 pr-2 pl-4 backdrop-blur dark:border-zinc-800">
        <h1 className="text-base font-semibold">내 프로필</h1>
        <LogoutButton />
      </header>
      <Suspense fallback={<ProfileSkeleton />}>
        <MyProfile />
      </Suspense>
    </main>
  );
}

async function MyProfile() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return <ProfileView userId={user.id} meId={user.id} />;
}
