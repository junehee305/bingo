"use client";
// 앱 방문 기록 app_visit (담당: 남길). app/layout.tsx에 한 번 붙어 있고 아무것도 그리지 않는다.
// 재방문율 · D1/D3/D5 리텐션 계산용 (docs/METRICS.md). profiles.last_seen_at은 마지막 한 번만 남아서 날짜별 계산이 안 된다.
// - 앱을 열 때, 화면을 옮길 때, 다른 앱 · 탭에 갔다가 돌아올 때 확인해서 사람당 1시간에 한 번만 남긴다
//   (마지막으로 남긴 시각과 누구로 남겼는지를 이 브라우저에 저장)
// - (준희 12/28) 로그인 안 한 방문도 남긴다 (user_id 없이 anon_id로, lib/events.ts).
//   로그인 전에 남겼어도 로그인하면 1시간을 기다리지 않고 본인 이름으로 한 번 더 남긴다 (주간 접속자 WAU는 로그인 기록으로 센다)
// - 알림 메일 링크(?from=email)로 앱을 열었으면 1시간이 안 지났어도 남긴다 (메일이 사람을 데려왔는지 보려고)
//   메일 링크 방문은 한 번만 email로 남긴다 (주소에 from=email이 남아 있어도 돌아올 때마다 또 세지 않게)
// - standalone: 홈 화면에 설치한 앱으로 열었는지 (브라우저가 알려 주는 값, 아이폰 사파리는 navigator.standalone)
import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { sendEvent } from "@/lib/events";
import { createClient } from "@/lib/supabase/client";

const STORAGE_KEY = "bingo_visit_logged_at";
const INTERVAL_MS = 60 * 60 * 1000; // 1시간

function isStandalone() {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

/** 마지막으로 남긴 시각. 그때와 다른 사람(로그인 전 → 후, 계정 바꿈)이면 0. 저장 값: "누구:시각" (누구 = 계정 id 또는 anon) */
function lastLoggedAt(who: string) {
  try {
    const [savedWho, at] = (localStorage.getItem(STORAGE_KEY) ?? "").split(":");
    if (at === undefined) return 0; // 예전 형식(시각만)이면 한 번 더 남긴다
    return savedWho === who ? Number(at) || 0 : 0;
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
  sending = true;
  try {
    const { data } = await createClient().auth.getSession();
    const who = data.session?.user.id ?? "anon";
    const fromEmail = !emailLogged && new URLSearchParams(window.location.search).get("from") === "email";
    if (!fromEmail && Date.now() - lastLoggedAt(who) < INTERVAL_MS) return;

    const ok = await sendEvent("app_visit", { source: fromEmail ? "email" : "direct", standalone: isStandalone() });
    if (!ok) return;
    if (fromEmail) emailLogged = true;
    try {
      localStorage.setItem(STORAGE_KEY, `${who}:${Date.now()}`);
    } catch {}
  } finally {
    sending = false;
  }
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
