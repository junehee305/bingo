// 로그인 후 원래 가려던 화면으로 보내기 (담당: 준희). 서버(proxy · 구글 콜백)와 브라우저(로그인 화면) 양쪽에서 쓴다.
// 예: 로그아웃 상태로 메일의 /chat/방id 링크를 누름 → /login?next=/chat/방id → 로그인 → 그 채팅방
// 온보딩을 안 끝낸 사람은 /onboarding?next=... 를 거쳐서 간다 (온보딩 = 닉네임 정하기, 끝나면 next로).

/** 로그인 주소에 붙는 이름: /login?next=... */
export const NEXT_PARAM = "next";
/** 구글 로그인은 다른 사이트에 다녀오므로 쿠키에 잠깐 담아 둔다.
 *  (콜백 주소에 ?next=를 붙이면 Supabase에 등록된 주소와 달라져서 로그인이 실패할 수 있다) */
export const NEXT_COOKIE = "bingo_next";

const FAKE_ORIGIN = "http://bingo.invalid"; // 주소 해석용. 실제로 접속하지 않는다
const BLOCKED = ["/login", "/auth", "/onboarding", "/api"]; // 로그인 후에 돌아갈 화면이 아닌 곳

/** 우리 앱 안의 주소면 정리해서 돌려주고, 아니면 null.
 *  주소의 next는 누구나 바꿀 수 있으므로, 다른 사이트로 보내는 값(https://…, //…)을 여기서 막는다. */
export function safeNextPath(value: string | null | undefined): string | null {
  if (!value || !value.startsWith("/")) return null;
  let url: URL;
  try {
    url = new URL(value, FAKE_ORIGIN);
  } catch {
    return null;
  }
  // "/.//다른사이트"처럼 정리한 뒤에 //로 시작하게 되는 값도 막는다
  if (url.origin !== FAKE_ORIGIN || url.pathname.startsWith("//")) return null;
  if (url.pathname === "/") return null; // 홈은 기본값이라 따로 들고 다니지 않는다
  if (BLOCKED.some((path) => url.pathname === path || url.pathname.startsWith(`${path}/`))) return null;
  return url.pathname + url.search;
}

/** 로그인 화면 주소 (돌아갈 곳이 있으면 ?next=를 붙인다) */
export function loginPath(next: string | null): string {
  return next ? `/login?${NEXT_PARAM}=${encodeURIComponent(next)}` : "/login";
}

/** 홈 피드 위에 로그인 팝업을 띄우는 주소 이름: /?login=돌아올 화면 (components/LoginSheet.tsx가 읽는다) */
export const LOGIN_POPUP_PARAM = "login";

/** 로그인이 필요한 화면에 로그인 안 하고 들어왔을 때 보낼 곳: 홈 피드 + 로그인 팝업 (12/28).
 *  전체 로그인 화면(/login)은 카톡 안 브라우저 · 구글 로그인 실패 때만 쓴다 */
export function loginPopupPath(next: string | null): string {
  return `/?${LOGIN_POPUP_PARAM}=${encodeURIComponent(next ?? "/")}`;
}

/** 온보딩 화면 주소 (끝나고 돌아갈 곳이 있으면 ?next=를 붙인다) */
export function onboardingPath(next: string | null): string {
  return next ? `/onboarding?${NEXT_PARAM}=${encodeURIComponent(next)}` : "/onboarding";
}

/** 로그인한 뒤 갈 곳 */
export function afterLoginPath(onboarded: boolean | null | undefined, next: string | null): string {
  if (!onboarded) return onboardingPath(next);
  return next ?? "/";
}
