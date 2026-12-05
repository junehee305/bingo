// 게시판 시간 표시. components/PostCard.tsx와 같은 형식 (예: 12월 5일 오후 3:00)
const dateFormat = new Intl.DateTimeFormat("ko-KR", {
  month: "long",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
  timeZone: "Asia/Seoul",
});

export function formatDate(iso: string) {
  return dateFormat.format(new Date(iso));
}
