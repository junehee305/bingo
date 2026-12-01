import type { Metadata } from "next";
import GoogleLoginButton from "@/components/GoogleLoginButton";
import AuthForm from "./AuthForm";

export const metadata: Metadata = { title: "로그인 · BINGO" };

// 로그인 · 회원가입 화면 (담당: 준희). 기능 명세: app/login/README.md
export default function LoginPage() {
  return (
    <main className="flex min-h-screen flex-col justify-center px-6 py-12">
      <div className="mb-10 text-center">
        <h1 className="text-3xl font-extrabold tracking-tight">BINGO</h1>
        <p className="mt-2 text-sm text-zinc-500">같은 작품, 다른 관점을 나누는 감상 공유</p>
      </div>
      <AuthForm />
      {/* 구글 로그인 (담당: 하연) — components/GoogleLoginButton.tsx를 채우면 여기에 나타난다 */}
      <div className="mt-4">
        <GoogleLoginButton />
      </div>
    </main>
  );
}
