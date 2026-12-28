"use client";
// 로그인 팝업 (담당: 준희, 12/28). app/layout.tsx에 한 번 붙어 있다.
// 홈 피드 · 게시판은 로그인 없이 보이므로, 로그인이 필요한 걸 누르면 화면 전체를 바꾸지 않고 그 위에 작은 팝업을 띄운다.
// - 좋아요 · 댓글 · 즐겨찾기: lib/loginGate.ts의 ensureMember → openLogin이 신호를 보낸다
// - 로그인이 필요한 화면으로 가는 링크(글쓰기, 프로필 · 채팅 탭, 매칭 시작하기 등): 여기서 링크 누름을 가로챈다
// 구글 로그인 후 돌아올 화면(next)을 넘겨서, 로그인하면 하려던 화면으로 간다 (닉네임을 안 정했으면 온보딩을 거쳐서)
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import GoogleLoginButton from "@/components/GoogleLoginButton";
import { LOGIN_EVENT, openLogin } from "@/lib/loginGate";
import { safeNextPath } from "@/lib/nextPath";
import { isPublicPath } from "@/lib/publicPaths";
import { createClient } from "@/lib/supabase/client";

export default function LoginSheet() {
  const [next, setNext] = useState<string | null | undefined>(undefined); // undefined = 닫힘
  // 로그인 여부. 확인 전(null)에는 링크를 가로채지 않는다 (proxy가 대신 로그인 화면으로 보낸다)
  const loggedIn = useRef<boolean | null>(null);

  // 로그인 여부 알아 두기 (링크 누름은 바로 판단해야 해서 미리 확인)
  useEffect(() => {
    const supabase = createClient();
    void supabase.auth.getSession().then(({ data }) => {
      loggedIn.current = !!data.session;
    });
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      loggedIn.current = !!session;
    });
    return () => data.subscription.unsubscribe();
  }, []);

  // 팝업 열기 신호
  useEffect(() => {
    function onOpen(e: Event) {
      setNext((e as CustomEvent<{ next: string | null }>).detail?.next ?? null);
    }
    window.addEventListener(LOGIN_EVENT, onOpen);
    return () => window.removeEventListener(LOGIN_EVENT, onOpen);
  }, []);

  // 로그인이 필요한 화면으로 가는 링크를 누르면 이동 대신 팝업
  // (캡처 단계에서 먼저 받아서 Next.js Link가 이동하기 전에 멈춘다)
  useEffect(() => {
    function onClick(e: MouseEvent) {
      if (loggedIn.current !== false) return;
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const anchor = (e.target as Element | null)?.closest?.("a[href]");
      if (!(anchor instanceof HTMLAnchorElement) || anchor.target === "_blank") return;
      const url = new URL(anchor.href, window.location.href);
      if (url.origin !== window.location.origin || isPublicPath(url.pathname)) return;
      e.preventDefault();
      e.stopPropagation();
      openLogin(safeNextPath(url.pathname + url.search));
    }
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);

  // Esc로 닫기
  useEffect(() => {
    if (next === undefined) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setNext(undefined);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [next]);

  if (next === undefined) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 px-6"
      onClick={() => setNext(undefined)}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="login-sheet-title"
        className="relative w-full max-w-xs rounded-2xl bg-background p-6 text-center shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={() => setNext(undefined)}
          aria-label="닫기"
          className="absolute top-3 right-3 rounded-full p-1.5 text-zinc-400 hover:text-foreground"
        >
          <svg viewBox="0 0 24 24" width={18} height={18} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" aria-hidden>
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
        <p className="text-sm font-extrabold tracking-tight">BINGO</p>
        <p id="login-sheet-title" className="mt-3 text-lg font-bold break-keep">
          로그인하고 이어서 하기
        </p>
        <div className="mt-5">
          <GoogleLoginButton next={next} />
        </div>
        <p className="mt-4 text-[11px] text-zinc-400">
          가입하면{" "}
          <Link href="/privacy" className="underline">
            개인정보처리방침
          </Link>
          에 동의하는 것으로 봐요.
        </p>
      </div>
    </div>
  );
}
