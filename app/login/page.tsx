import type { Metadata } from "next";
import Link from "next/link";
import GoogleLoginButton from "@/components/GoogleLoginButton";
import OpenInBrowser from "@/components/OpenInBrowser";
import AuthForm from "./AuthForm";

export const metadata: Metadata = { title: "로그인 · BINGO" };

// 로그인 · 회원가입 화면 (담당: 준희). 기능 명세: app/login/README.md
export default function LoginPage() {
  return (
    <main className="flex min-h-screen flex-col justify-center px-6 py-12">
      {/* 카톡 안에서 열었으면 기본 브라우저로 다시 열기 (components/OpenInBrowser.tsx) */}
      <OpenInBrowser />
      <div className="mb-10 text-center">
        <h1 className="text-3xl font-extrabold tracking-tight">BINGO</h1>
        <p className="mt-2 text-sm text-zinc-500">같은 작품, 다른 관점을 나누는 감상 공유</p>
      </div>
      <AuthForm />
      {/* 구글 로그인 버튼 (components/GoogleLoginButton.tsx) */}
      <div className="mt-4">
        <GoogleLoginButton />
      </div>
      <p className="mt-8 text-center text-xs text-zinc-400">
        가입하면 <Link href="/privacy" className="underline">개인정보처리방침</Link>에 동의하는 것으로 봐요.
      </p>
    </main>
  );
}
