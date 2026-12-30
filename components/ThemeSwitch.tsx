"use client";
// 라이트 / 다크 모드 스위치 (담당: 남길). 내 프로필 오른쪽 위에 쓴다.
// - 한 번도 안 누르면 휴대폰 설정을 따르고, 누르면 고른 모드로 고정된다 (이 브라우저에만 저장, lib/theme.ts)
// - 스위치 모양은 state가 아니라 CSS(dark:)로 바꾼다 → 서버가 모드를 몰라도 처음부터 맞는 쪽에 그려진다
import { useLayoutEffect, useSyncExternalStore } from "react";
import { THEME_KEY } from "@/lib/theme";

const CHANGE_EVENT = "bingo-theme";
const DARK_QUERY = "(prefers-color-scheme: dark)";

/** 지금 화면이 다크 모드인지: 고른 모드가 먼저, 없으면 휴대폰 설정 */
function isDark() {
  const chosen = document.documentElement.getAttribute("data-theme");
  return chosen ? chosen === "dark" : window.matchMedia(DARK_QUERY).matches;
}

function subscribe(onChange: () => void) {
  const media = window.matchMedia(DARK_QUERY);
  media.addEventListener("change", onChange);
  window.addEventListener(CHANGE_EVENT, onChange);
  return () => {
    media.removeEventListener("change", onChange);
    window.removeEventListener(CHANGE_EVENT, onChange);
  };
}

function applyTheme(theme: string | null) {
  if (theme !== "light" && theme !== "dark") return;
  document.documentElement.setAttribute("data-theme", theme);
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

export default function ThemeSwitch() {
  const dark = useSyncExternalStore(subscribe, isDark, () => false);

  function toggle() {
    const next = isDark() ? "light" : "dark";
    applyTheme(next);
    try {
      localStorage.setItem(THEME_KEY, next);
    } catch {} // 저장이 막힌 브라우저에서는 새로고침 전까지만 적용된다
  }

  return (
    // before: 보이는 크기는 작게 두고 누르는 자리만 위아래로 넓힌다
    <button
      type="button"
      role="switch"
      aria-checked={dark}
      aria-label="다크 모드"
      onClick={toggle}
      className="tap relative mr-2 ml-1 h-6 w-11 shrink-0 rounded-full border border-input bg-surface before:absolute before:-inset-x-1 before:-inset-y-2.5"
    >
      <span className="absolute top-0.5 left-0.5 flex size-4.5 items-center justify-center rounded-full bg-primary text-primary-foreground transition-transform dark:translate-x-5">
        <svg viewBox="0 0 24 24" className="size-3 dark:hidden" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" aria-hidden>
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
        </svg>
        <svg viewBox="0 0 24 24" className="hidden size-3 dark:block" fill="none" stroke="currentColor" strokeWidth={2} strokeLinejoin="round" aria-hidden>
          <path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z" />
        </svg>
      </span>
    </button>
  );
}

/** 모든 화면에 한 번 둔다 (app/layout.tsx, 아무것도 그리지 않음).
 *  - 다른 탭에서 모드를 바꾸면 이 탭도 맞춘다
 *  - 개발 서버에서는 React가 <html>의 data-theme을 한 번 지우므로 다시 적용한다 (Next.js 문서 preventing-flash-before-hydration) */
export function ThemeSync() {
  useLayoutEffect(() => {
    try {
      applyTheme(localStorage.getItem(THEME_KEY));
    } catch {}
    function onStorage(e: StorageEvent) {
      if (e.key === THEME_KEY) applyTheme(e.newValue);
    }
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);
  return null;
}
