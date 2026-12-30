import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import ThemeSwitch from "@/components/ThemeSwitch";
import AdminLink from "./AdminLink";
import { getCurrentUser } from "./data";
import ProfileSkeleton from "./ProfileSkeleton";
import ProfileView from "./ProfileView";

export const metadata: Metadata = { title: "내 프로필 · BINGO" };

// 내 프로필 (담당: 하연). 기능 명세: app/profile/README.md
// 로그인 쿠키를 읽으므로 <Suspense> 안에서 내 id를 확인한다 (cacheComponents 규칙).
export default function MyProfilePage() {
  return (
    <main>
      <header className="sticky top-0 z-10 box-content flex h-14 items-center border-b border-zinc-200 bg-background/95 pr-2 pl-4 backdrop-blur dark:border-zinc-800">
        <h1 className="text-lg font-semibold">내 프로필</h1>
        <div className="ml-auto flex items-center">
          {/* 관리자에게만 보인다 */}
          <Suspense fallback={null}>
            <AdminLink />
          </Suspense>
          {/* (남길 추가) 문의 · 불편사항 보내기 */}
          <Link href="/contact" className="tap-text px-2 py-1 text-xs text-zinc-500">
            문의하기
          </Link>
          {/* (남길 추가) 라이트 / 다크 모드 스위치 */}
          <ThemeSwitch />
        </div>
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
