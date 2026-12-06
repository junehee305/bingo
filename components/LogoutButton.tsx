"use client";
// 로그아웃 버튼 (담당: 준희). 누르면 Supabase 로그아웃 → /login으로 이동
// 사용: <LogoutButton />  ·  모양을 직접 정하려면 <LogoutButton unstyled className="..." />
import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function LogoutButton({ className = "", unstyled = false }: { className?: string; unstyled?: boolean }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);

  async function logout() {
    setLoading(true);
    setError(false);
    const { error } = await createClient().auth.signOut();
    if (error) {
      setError(true);
      setLoading(false);
      return;
    }
    router.replace("/login");
    router.refresh(); // 서버 화면도 로그아웃 상태로 다시 그리기
  }

  return (
    <button
      type="button"
      onClick={logout}
      disabled={loading}
      className={
        unstyled ? className : `rounded-full px-3 py-1.5 text-sm text-zinc-600 disabled:opacity-50 dark:text-zinc-400 ${className}`
      }
    >
      {loading ? "로그아웃 중…" : error ? "다시 시도" : "로그아웃"}
    </button>
  );
}
