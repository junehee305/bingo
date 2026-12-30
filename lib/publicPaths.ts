// 로그인 없이 열리는 주소 (담당: 준희). proxy(lib/supabase/proxy.ts)와 로그인 팝업(components/LoginSheet.tsx)이 같이 쓴다.
// - / · /board · /board/work/작품id · /board/글id: 홈 피드 · 게시판 · 작품별 게시판 · 글 상세 (읽기만, 쓰기는 누를 때 로그인)
//   새 글 쓰기(/board/new) · 글 수정(/board/글id/edit) · 좋아요 누른 사람(/board/글id/likes)은 로그인 필요
// - /question/질문id: 오늘의 질문 · 지난 질문 + 댓글 (읽기만, 댓글 쓰기는 누를 때 로그인, 하연 추가 12/31)
// - /match: 매칭 소개 + "매칭 시작하기" (누르면 로그인 → /match/start)
// - /chat: 채팅 목록. 로그인 안 했으면 "아직 채팅이 없어요" 위에 로그인 팝업 (채팅방 /chat/방id는 로그인 필요)
// - /login: 로그인 화면
// - /auth/...: 구글 로그인 콜백
// - /privacy: 개인정보처리방침 (구글 OAuth 앱 게시에 공개 페이지가 필요)
// - /api/match: Vercel Cron이 부름 (CRON_SECRET으로 따로 보호)
// - /api/events: 행동 로그. 로그인 안 한 방문자의 방문 · 로그인 팝업도 남긴다 (받는 이벤트는 route.ts가 거른다)
// - /api/dev-activity: 개발 중 배지 (개발 모드에서만 동작, 배포 사이트에서는 404)
// - /api/notify-digest: 하루 1번 알림 메일, Vercel Cron이 부름 (CRON_SECRET으로 따로 보호, 하연 추가)
export function isPublicPath(pathname: string) {
  return (
    pathname === "/" ||
    pathname === "/board" ||
    /^\/board\/work\/[^/]+$/.test(pathname) ||
    (/^\/board\/[^/]+$/.test(pathname) && pathname !== "/board/new") ||
    /^\/question\/[^/]+$/.test(pathname) ||
    pathname === "/match" ||
    pathname === "/chat" ||
    pathname === "/login" ||
    pathname.startsWith("/auth/") ||
    pathname === "/privacy" ||
    pathname === "/api/match" ||
    pathname.startsWith("/api/match/") ||
    pathname === "/api/notify-digest" ||
    pathname === "/api/dev-activity" ||
    pathname === "/api/events"
  );
}
