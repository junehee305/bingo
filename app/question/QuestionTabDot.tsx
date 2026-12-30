"use client";
// 홈 "오늘의 질문" 탭의 빨간 점 (담당: 하연). 한국 시간 날짜가 바뀌어 새 질문이 나왔는데 아직 탭을 안 열어 봤으면 보인다.
// - 마지막으로 연 질문 날짜를 이 브라우저(localStorage)에 남긴다 → 질문 탭을 열면 MarkQuestionSeen이 오늘 날짜로 바꾼다
// - 질문은 날짜마다 하나라서 서버에 묻지 않고 날짜만 비교한다
// - 서버에서 그릴 때는 저장소를 못 읽으므로 점 없이 그리고, 브라우저에서 읽은 뒤 보인다 (useSyncExternalStore)
import { useEffect, useSyncExternalStore } from "react";

const SEEN_KEY = "bingo_question_seen"; // 마지막으로 연 질문 날짜 "2026-12-31"
const CHANGE_EVENT = "bingo-question-seen";

const kstDay = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul", year: "numeric", month: "2-digit", day: "2-digit" });

function readSeen(): string | null {
  try {
    return localStorage.getItem(SEEN_KEY);
  } catch {
    return null;
  }
}

function subscribe(onChange: () => void) {
  window.addEventListener(CHANGE_EVENT, onChange);
  window.addEventListener("storage", onChange); // 다른 탭에서 열었을 때
  window.addEventListener("focus", onChange); // 자정을 넘겨 돌아왔을 때
  return () => {
    window.removeEventListener(CHANGE_EVENT, onChange);
    window.removeEventListener("storage", onChange);
    window.removeEventListener("focus", onChange);
  };
}

/** 안 본 새 질문이 있는지 (오늘 날짜를 아직 안 열어 봄) */
function hasNew() {
  return readSeen() !== kstDay.format(new Date());
}

/** 탭 글자 바로 뒤 위에 붙는 빨간 점.
 *  - 탭 바깥 모서리에 두면 옆 탭(추천)에 붙은 것처럼 보여서 탭 안쪽에 둔다
 *  - 폭을 차지하면 구분선 양쪽 간격이 달라져서, 글자 위에 띄워(absolute) 탭의 안쪽 여백에 들어가게 한다
 *  부르는 쪽: 글자를 relative로 감싸고 그 안에 넣는다 */
export function QuestionNewDot() {
  const show = useSyncExternalStore(subscribe, hasNew, () => false);
  if (!show) return null;
  // 네모를 둥글게 깎는 방식(rounded-full)은 화면 확대 비율에 따라 가로 · 세로가 다르게 반올림되어 납작해 보여서,
  // 크기가 조금 흔들려도 항상 동그랗게 그려지는 SVG 원으로 그린다
  return (
    <svg
      viewBox="0 0 8 8"
      width={7}
      height={7}
      className="absolute -top-0.5 -right-2 text-red-500"
      aria-label="새 질문"
      role="status"
    >
      <circle cx="4" cy="4" r="4" fill="currentColor" />
    </svg>
  );
}

/** 질문 탭이 보이면 오늘 질문을 본 것으로 남긴다 (아무것도 그리지 않음) */
export function MarkQuestionSeen() {
  useEffect(() => {
    try {
      localStorage.setItem(SEEN_KEY, kstDay.format(new Date()));
    } catch {}
    window.dispatchEvent(new Event(CHANGE_EVENT));
  }, []);
  return null;
}
