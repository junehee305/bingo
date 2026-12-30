"use client";
// 로그인 팝업 (담당: 준희, 12/28). app/layout.tsx에 한 번 붙어 있다.
// 홈 피드 · 게시판은 로그인 없이 보이므로, 로그인이 필요한 걸 누르면 화면 전체를 바꾸지 않고 그 위에 작은 팝업을 띄운다.
// - 좋아요 · 댓글 · 즐겨찾기: lib/loginGate.ts의 ensureMember → openLogin이 신호를 보낸다
// - 로그인이 필요한 화면으로 가는 링크(글쓰기, 프로필 · 채팅 탭, 매칭 시작하기 등): 여기서 링크 누름을 가로챈다
// - 주소를 직접 열었거나 새로고침 등으로 proxy를 거치면 홈 피드 /?login=원래 주소 로 와서 여기서 팝업을 띄운다
// 구글 로그인 후 돌아올 화면(next)을 넘겨서, 로그인하면 하려던 화면으로 간다 (닉네임을 안 정했으면 온보딩을 거쳐서)
// 주소의 login을 읽으므로 layout에서 <Suspense>로 감싼다 (cacheComponents 규칙)
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import GoogleLoginButton from "@/components/GoogleLoginButton";
import { openLogin, registerLoginPopup } from "@/lib/loginGate";
import { createClient } from "@/lib/supabase/client";
import { LOGIN_POPUP_PARAM, safeNextPath } from "@/lib/nextPath";
import { isPublicPath } from "@/lib/publicPaths";
import Logo from "./Logo";

/** 우리 Supabase 프로젝트의 로그인 쿠키 이름: sb-프로젝트id-auth-token (길면 .0 .1로 나뉨).
 *  localhost에서는 다른 프로젝트의 sb-… 쿠키가 같이 있을 수 있어서 프로젝트 id까지 맞춰 본다 */
const AUTH_COOKIE = `sb-${new URL(process.env.NEXT_PUBLIC_SUPABASE_URL!).hostname.split(".")[0]}-auth-token`;

/** 로그인 쿠키가 있는지. 링크 누름은 바로 판단해야 해서 쿠키를 직접 본다 (로그아웃 · 탈퇴하면 쿠키가 지워진다) */
function hasLoginCookie() {
  return document.cookie.split(";").some((c) => {
    const name = c.trim().split("=")[0];
    return name === AUTH_COOKIE || name.startsWith(`${AUTH_COOKIE}.`);
  });
}

export default function LoginSheet() {
  const [next, setNext] = useState<string | null | undefined>(undefined); // undefined = 닫힘
  const router = useRouter();
  const loginParam = useSearchParams().get(LOGIN_POPUP_PARAM);

  // 팝업 열기 함수 등록 (lib/loginGate.ts의 openLogin이 부른다)
  useEffect(() => registerLoginPopup((value) => setNext(value)), []);

  // proxy가 /?login=원래 주소 로 보냈으면 팝업 열기 + 주소에서 login 지우기 (새로고침해도 또 뜨지 않게)
  // (하연 12/31) 쿠키가 있는지만 보지 않고 로그인이 살아 있는지 proxy와 같은 방법(getClaims)으로 확인한다.
  //   만료된 로그인 쿠키가 남아 있으면 링크 가로채기는 로그인한 걸로 보고 이동 → proxy가 여기로 보냄 →
  //   쿠키만 보면 또 로그인한 걸로 보여 팝업 없이 홈으로 튕겼다. getClaims가 만료된 로그인을 지워 주므로 다음부터는 바로 팝업
  useEffect(() => {
    if (loginParam === null) return;
    const next = safeNextPath(loginParam);
    router.replace("/", { scroll: false });
    void createClient()
      .auth.getClaims()
      .then(({ data }) => {
        if (!data?.claims?.sub) openLogin(next, "redirect");
      });
  }, [loginParam, router]);

  // 로그인이 필요한 화면으로 가는 링크를 누르면 이동 대신 팝업
  // (캡처 단계에서 먼저 받아서 Next.js Link가 이동하기 전에 멈춘다)
  useEffect(() => {
    function onClick(e: MouseEvent) {
      if (hasLoginCookie()) return;
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const anchor = (e.target as Element | null)?.closest?.("a[href]");
      if (!(anchor instanceof HTMLAnchorElement) || anchor.target === "_blank") return;
      const url = new URL(anchor.href, window.location.href);
      if (url.origin !== window.location.origin || isPublicPath(url.pathname)) return;
      e.preventDefault();
      e.stopPropagation();
      openLogin(safeNextPath(url.pathname + url.search), "link");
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-8"
      onClick={() => setNext(undefined)}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="login-sheet-title"
        className="relative w-full max-w-xs rounded-2xl bg-background p-6 text-center shadow-lg"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={() => setNext(undefined)}
          aria-label="닫기"
          className="tap absolute top-1 right-1 flex h-11 w-11 items-center justify-center rounded-full text-zinc-400"
        >
          <svg viewBox="0 0 24 24" width={18} height={18} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" aria-hidden>
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
        <p className="text-sm"><Logo /></p>
        <p id="login-sheet-title" className="mt-3 text-lg font-semibold break-keep">
          로그인하고 이어서 하기
        </p>
        <div className="mt-4">
          <GoogleLoginButton next={next} />
        </div>
        <p className="mt-4 text-xs text-zinc-400">
          가입하면{" "}
          <Link href="/privacy" className="tap-text underline">
            개인정보처리방침
          </Link>
          에 동의하는 것으로 봐요.
        </p>
      </div>
    </div>
  );
}
