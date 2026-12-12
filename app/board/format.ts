// 게시판 시간 표시 (담당: 남길). 서버 화면(page.tsx, PostCard)에서 쓴다. 모두 한국 시간 기준.
// - 글 목록 카드 · 댓글: formatRelative → "방금 전" / "N분 전" / "N시간 전" / "N일 전" (모두 내림), 7일부터는 "12월 2일"
// - 글 상세 (댓글은 시간에 마우스를 올렸을 때): formatDate → "12월 5일 오후 3:00"
// 올해가 아닌 글은 앞에 연도를 붙인다 (예: 2025년 12월 2일)
const TIME_ZONE = "Asia/Seoul";

const dateTimeFormat = new Intl.DateTimeFormat("ko-KR", {
  month: "long",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
  timeZone: TIME_ZONE,
});
const dateTimeWithYearFormat = new Intl.DateTimeFormat("ko-KR", {
  year: "numeric",
  month: "long",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
  timeZone: TIME_ZONE,
});
const dayFormat = new Intl.DateTimeFormat("ko-KR", { month: "long", day: "numeric", timeZone: TIME_ZONE });
const dayWithYearFormat = new Intl.DateTimeFormat("ko-KR", {
  year: "numeric",
  month: "long",
  day: "numeric",
  timeZone: TIME_ZONE,
});
const yearFormat = new Intl.DateTimeFormat("en-US", { year: "numeric", timeZone: TIME_ZONE });

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** 한국 시간으로 올해 글인지 */
function isThisYear(date: Date, now: number) {
  return yearFormat.format(date) === yearFormat.format(now);
}

/** 날짜 + 시각 (예: 12월 5일 오후 3:00) — 글 상세 · 댓글 */
export function formatDate(iso: string, now = Date.now()) {
  const date = new Date(iso);
  return (isThisYear(date, now) ? dateTimeFormat : dateTimeWithYearFormat).format(date);
}

/** 지난 시간 (예: 3분 전, 1시간 전, 6일 전). 7일이 지나면 날짜만 (예: 12월 2일) — 글 목록 카드
 *  - 모두 내림: 1시간 59분 전 → "1시간 전", 6일 23시간 전 → "6일 전"
 *  - 1분이 안 됐으면 "방금 전" ("0분 전" 대신. 서버와 시계가 조금 어긋나 미래 시각이어도 여기로) */
export function formatRelative(iso: string, now = Date.now()) {
  const date = new Date(iso);
  const diff = now - date.getTime();
  if (Number.isNaN(diff)) return "";
  if (diff < MINUTE) return "방금 전";
  if (diff < HOUR) return `${Math.floor(diff / MINUTE)}분 전`;
  if (diff < DAY) return `${Math.floor(diff / HOUR)}시간 전`;
  if (diff < 7 * DAY) return `${Math.floor(diff / DAY)}일 전`;
  return (isThisYear(date, now) ? dayFormat : dayWithYearFormat).format(date);
}
