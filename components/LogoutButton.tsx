"use client";
// 로그아웃 버튼 (담당: 준희, 하연 수정). 누르면 "로그아웃할까요?" 확인 창 → Supabase 로그아웃 → /login으로 이동
// 사용: <LogoutButton />  ·  모양을 직접 정하려면 <LogoutButton unstyled className="..." />
import { useLayoutEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function LogoutButton({ className = "", unstyled = false }: { className?: string; unstyled?: boolean }) {
  const router = useRouter();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);

  // 다른 화면에 갔다 돌아와도 "로그아웃 중…" · 확인 창이 남지 않게 (Next.js가 화면 상태를 보관하기 때문)
  useLayoutEffect(
    () => () => {
      setConfirmOpen(false);
      setLoading(false);
      setError(false);
    },
    [],
  );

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

  function close() {
    if (loading) return;
    setConfirmOpen(false);
    setError(false);
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setConfirmOpen(true)}
        className={
          unstyled ? className : `tap rounded-full px-3 py-1.5 text-sm text-zinc-600 disabled:opacity-40 dark:text-zinc-400 ${className}`
        }
      >
        로그아웃
      </button>

      {confirmOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-8" onClick={close}>
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="logout-title"
            className="w-full max-w-xs rounded-2xl bg-background p-6 text-left shadow-lg"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 id="logout-title" className="text-base font-semibold text-foreground">
              로그아웃할까요?
            </h2>
            {error && <p className="mt-2 text-sm text-red-600">로그아웃하지 못했어요. 다시 시도해 주세요</p>}
            <div className="mt-5 flex gap-2">
              <button
                type="button"
                onClick={close}
                disabled={loading}
                className="tap flex-1 rounded-lg border border-zinc-300 py-2.5 text-sm font-semibold text-foreground dark:border-zinc-700"
              >
                취소
              </button>
              <button
                type="button"
                onClick={logout}
                disabled={loading}
                autoFocus
                className="tap-fill flex-1 rounded-lg bg-foreground py-2.5 text-sm font-semibold text-background disabled:opacity-40"
              >
                {loading ? "로그아웃 중…" : "로그아웃"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
