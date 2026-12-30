import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/app/profile/data";
import BackHeader from "@/components/BackHeader";
import ContactForm from "./ContactForm";

export const metadata: Metadata = { title: "문의하기 · BINGO" };

// 문의하기 (담당: 남길): 문의 · 불편사항을 서비스 메일로 받는다. 들어오는 곳: 내 프로필 오른쪽 위 "문의하기"
// 로그인 필요 (lib/publicPaths.ts에 없는 주소라 proxy가 막아 준다)
export default function ContactPage() {
  return (
    <main>
      <BackHeader title="문의하기" />
      <Suspense fallback={<p className="px-4 py-8 text-sm text-zinc-500">불러오는 중…</p>}>
        <Contact />
      </Suspense>
    </main>
  );
}

async function Contact() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  // key: 다른 계정으로 로그인하면 앞 사람이 쓰던 내용이 남지 않게
  return <ContactForm key={user.id} hasEmail={Boolean(user.email)} />;
}
