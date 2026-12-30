"use client";
// 카톡 안에서 링크를 열면 폰의 기본 브라우저로 다시 열어 준다 (담당: 준희). 로그인 화면(app/login/page.tsx)에 끼워져 있다.
// - 이유: 카톡 안의 브라우저에서는 구글 로그인이 막힌다 (구글 정책)
// - 로그인 안 한 사람은 어떤 링크를 눌러도 /login?next=원래 주소 로 오므로, 여기 한 곳에만 있으면 된다
// - 자동으로 안 열리면(카톡 버전 차이) 버튼과 직접 여는 방법이 보인다. 카톡이 아니면 아무것도 그리지 않는다
import { useEffect, useSyncExternalStore } from "react";
import { NEXT_PARAM, safeNextPath } from "@/lib/nextPath";
import Logo from "./Logo";

/** 화면을 다시 그려도 자동으로 여는 건 한 번만 */
let opened = false;

/** 카톡의 "외부 브라우저로 열기" 기능. 원래 가려던 화면(next)이 있으면 그 화면으로 연다 */
function openExternal() {
  const next = safeNextPath(new URLSearchParams(window.location.search).get(NEXT_PARAM));
  const url = window.location.origin + (next ?? "/");
  window.location.href = `kakaotalk://web/openExternal?url=${encodeURIComponent(url)}`;
}

export default function OpenInBrowser() {
  // 어떤 앱인지는 브라우저에서만 알 수 있어서, 서버에서 그릴 때는 false로 둔다
  const inKakao = useSyncExternalStore(
    noop,
    () => /KAKAOTALK/i.test(navigator.userAgent),
    () => false,
  );

  useEffect(() => {
    if (!inKakao || opened) return;
    opened = true;
    openExternal();
  }, [inKakao]);

  if (!inKakao) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="open-in-browser-title"
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-background px-6 text-center"
    >
      <p className="text-3xl"><Logo /></p>
      <h1 id="open-in-browser-title" className="mt-8 text-lg font-semibold break-keep">
        브라우저에서 열어 주세요
      </h1>
      <p className="mt-2 text-sm text-zinc-500 break-keep">카카오톡 안에서는 구글 로그인을 할 수 없어요.</p>
      <button
        type="button"
        onClick={openExternal}
        className="tap-fill mt-6 h-12 w-full max-w-xs rounded-lg bg-foreground text-sm font-semibold text-background"
      >
        브라우저에서 열기
      </button>
      <p className="mt-6 text-xs leading-relaxed text-zinc-500 break-keep">
        버튼을 눌러도 안 열리면 카카오톡 화면의 메뉴(⋮)나 공유 버튼에서
        <br />
        ‘다른 브라우저로 열기’ 또는 ‘Safari로 열기’를 눌러 주세요.
      </p>
    </div>
  );
}

/** 앱 종류는 화면 안에서 바뀌지 않으므로 구독할 것이 없다 */
function noop() {
  return () => {};
}
