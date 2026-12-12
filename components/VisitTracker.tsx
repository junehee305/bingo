"use client";
// 앱 방문 기록 app_visit (담당: 남길). app/layout.tsx에 한 번 붙어 있고 아무것도 그리지 않는다.
// 재방문율 · D1/D3/D5 리텐션 계산용 (docs/METRICS.md). profiles.last_seen_at은 마지막 한 번만 남아서 날짜별 계산이 안 된다.
// - 앱을 열 때, 화면을 옮길 때, 다른 앱 · 탭에 갔다가 돌아올 때 확인해서 사람당 1시간에 한 번만 남긴다
//   (마지막으로 남긴 시각을 이 브라우저에 저장. 로그인 전이면 저장이 안 되니 로그인 후 첫 화면에서 다시 시도)
// - 알림 메일 링크(?from=email)로 앱을 열었으면 1시간이 안 지났어도 남긴다 (메일이 사람을 데려왔는지 보려고)
//   메일 링크 방문은 한 번만 email로 남긴다 (주소에 from=email이 남아 있어도 돌아올 때마다 또 세지 않게)
// - standalone: 홈 화면에 설치한 앱으로 열었는지 (브라우저가 알려 주는 값, 아이폰 사파리는 navigator.standalone)
import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { sendEvent } from "@/lib/events";

const STORAGE_KEY = "bingo_visit_logged_at";
const INTERVAL_MS = 60 * 60 * 1000; // 1시간

function isStandalone() {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

function lastLoggedAt() {
  try {
    return Number(localStorage.getItem(STORAGE_KEY)) || 0;
  } catch {
    return 0; // 저장소를 못 쓰는 브라우저(사생활 보호 모드 등)면 매번 남긴다
  }
}

// 메일 링크 방문을 이미 남겼는지 (로그인 화면을 거쳐도 주소의 from=email이 따라오므로, 저장에 성공했을 때만 표시)
let emailLogged = false;
// 보내는 중이면 또 보내지 않는다 (화면 이동 · 돌아오기가 겹치거나 개발 모드에서 효과가 두 번 돌 때)
let sending = false;

async function logVisit() {
  if (sending) return;
  const fromEmail = !emailLogged && new URLSearchParams(window.location.search).get("from") === "email";
  if (!fromEmail && Date.now() - lastLoggedAt() < INTERVAL_MS) return;

  sending = true;
  const ok = await sendEvent("app_visit", { source: fromEmail ? "email" : "direct", standalone: isStandalone() });
  sending = false;
  if (!ok) return;
  if (fromEmail) emailLogged = true;
  try {
    localStorage.setItem(STORAGE_KEY, String(Date.now()));
  } catch {}
}

export default function VisitTracker() {
  const pathname = usePathname();

  // 처음 열 때 + 화면을 옮길 때 (로그인 직후 첫 화면 포함)
  useEffect(() => {
    void logVisit();
  }, [pathname]);

  // 다른 앱 · 탭에 갔다가 돌아올 때
  useEffect(() => {
    function onVisible() {
      if (document.visibilityState === "visible") void logVisit();
    }
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, []);

  return null;
}
