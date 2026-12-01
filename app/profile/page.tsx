import type { Metadata } from "next";
import LogoutButton from "@/components/LogoutButton";
import { DUMMY_ME_ID } from "@/lib/dummy";
import ProfileView from "./ProfileView";

export const metadata: Metadata = { title: "내 프로필 · BINGO" };

// 내 프로필 (담당: 하연). 기능 명세: app/profile/README.md
// 지금은 더미 사용자(DUMMY_ME_ID)를 "나"로 보여 준다.
// 로그인 연결 시: supabase.auth.getUser()로 내 id를 얻고, 그 부분을 <Suspense>로 감싼다.
export default function MyProfilePage() {
  return (
    <main>
      <header className="sticky top-0 z-10 flex items-center justify-between border-b border-zinc-200 bg-background/95 py-2 pr-2 pl-4 backdrop-blur dark:border-zinc-800">
        <h1 className="text-base font-semibold">내 프로필</h1>
        <LogoutButton />
      </header>
      <ProfileView userId={DUMMY_ME_ID} isMe />
    </main>
  );
}
