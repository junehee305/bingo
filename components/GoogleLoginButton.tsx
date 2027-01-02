"use client";
// 구글 로그인 버튼 (처음 만든 사람: 하연, 구현: 준희) — 로그인 화면(app/login/page.tsx)에 끼워져 있다.
// 누르면 구글 로그인 화면으로 갔다가 /auth/callback(app/auth/callback/route.ts)으로 돌아온다.
// 구글 로그인이 실패하면 콜백이 /login?error=google 로 보내고, 이 버튼 위에 안내를 띄운다.
// (준희 12/28) 로그인 팝업(components/LoginSheet.tsx)에도 들어간다. 그때는 돌아올 화면을 next로 직접 받는다.
import { useState, useSyncExternalStore } from "react";
import { NEXT_COOKIE, NEXT_PARAM, safeNextPath } from "@/lib/nextPath";
import { createClient } from "@/lib/supabase/client";

/** next: 로그인 후 돌아올 화면. 안 주면 주소의 ?next= (로그인 화면) */
export default function GoogleLoginButton({ next }: { next?: string | null } = {}) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [retried, setRetried] = useState(false);

  // 콜백에서 실패하고 돌아온 경우 (useSearchParams 대신 써서 로그인 화면을 Suspense로 감쌀 필요가 없다)
  // 주소는 브라우저에서만 읽을 수 있어서, 서버에서 그릴 때는 false로 둔다
  const failedBefore = useSyncExternalStore(
    noop,
    () => new URLSearchParams(window.location.search).get("error") === "google",
    () => false,
  );
  const message = error ?? (failedBefore && !retried ? "구글 로그인에 실패했어요. 다시 시도해 주세요." : null);

  async function handleClick() {
    setLoading(true);
    setError(null);
    setRetried(true);
    rememberNext(next);
    const { error } = await createClient().auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${window.location.origin}/auth/callback`,
        // (하연 추가) 구글 계정이 여러 개일 때 마지막 계정으로 바로 들어가지 않고 항상 계정 고르기 화면을 띄운다
        queryParams: { prompt: "select_account" },
      },
    });
    // 성공하면 구글 화면으로 이동하므로 여기까지 오지 않는다
    if (error) {
      setError("구글 로그인을 시작하지 못했어요. 잠시 후 다시 시도해 주세요.");
      setLoading(false);
    }
  }

  return (
    <div>
      {message && <p className="mb-2 text-center text-sm text-red-600">{message}</p>}
      <button
        type="button"
        onClick={handleClick}
        disabled={loading}
        className="tap flex h-11 w-full items-center justify-center gap-2 rounded-lg border border-zinc-300 bg-background text-base font-semibold disabled:opacity-40 dark:border-zinc-700"
      >
        <GoogleLogo />
        {loading ? "구글로 이동 중…" : "구글로 시작하기"}
      </button>
    </div>
  );
}

function GoogleLogo() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}

/** 로그인 후 갈 화면(/login?next=...)을 10분짜리 쿠키에 담는다. 없으면 전에 담아 둔 것을 지운다.
 *  구글에 다녀온 뒤 app/auth/callback/route.ts가 읽는다 */
function rememberNext(given?: string | null) {
  const next = safeNextPath(given !== undefined ? given : new URLSearchParams(window.location.search).get(NEXT_PARAM));
  document.cookie = `${NEXT_COOKIE}=${encodeURIComponent(next ?? "")}; path=/; max-age=${next ? 600 : 0}; samesite=lax`;
}

/** 주소는 화면 안에서 바뀌지 않으므로 구독할 것이 없다 */
function noop() {
  return () => {};
}
