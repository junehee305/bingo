import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import BackHeader from "@/components/BackHeader";
import { getCurrentUser, getProfile, getWatched } from "../data";
import EditProfileForm from "./EditProfileForm";
import DeleteAccount from "./DeleteAccount";
import PasswordForm from "./PasswordForm";

export const metadata: Metadata = { title: "프로필 관리 · BINGO" };

// 프로필 수정 (담당: 하연): 사진 · 닉네임 · 취향 한 줄 + 로그인 정보(이메일) · 비밀번호 바꾸기 · 회원 탈퇴
export default function EditProfilePage() {
  return (
    <main>
      <BackHeader title="프로필 관리" />
      <Suspense fallback={<p className="px-4 py-8 text-sm text-zinc-500">불러오는 중…</p>}>
        <EditProfile />
      </Suspense>
    </main>
  );
}

async function EditProfile() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const [profile, watched] = await Promise.all([getProfile(user.id), getWatched(user.id)]);
  if (!profile) redirect("/login");

  // 이메일 · 비밀번호로 가입한 계정만 비밀번호를 바꿀 수 있다 (구글 로그인은 비밀번호가 없음)
  const hasPassword = user.identities?.some((i) => i.provider === "email") ?? user.app_metadata.provider === "email";

  return (
    <>
      <EditProfileForm profile={profile} works={watched} />
      <section className="border-t-8 border-zinc-100 px-4 pt-4 pb-4 dark:border-zinc-900">
        <h2 className="text-sm font-semibold">로그인 정보</h2>
        <dl className="mt-3 flex items-center gap-3 text-sm">
          <dt className="shrink-0 text-zinc-500">이메일</dt>
          <dd className="min-w-0 truncate">{user.email ?? "없음"}</dd>
        </dl>
        <PasswordForm email={user.email ?? null} hasPassword={hasPassword} />
      </section>
      <DeleteAccount />
    </>
  );
}
