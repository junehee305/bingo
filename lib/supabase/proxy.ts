// proxy.ts(프로젝트 루트)에서 부르는 함수: 요청마다 로그인 세션을 확인하고, 만료가 가까우면 갱신해서 쿠키에 다시 써 준다.
// 그리고 로그인 여부에 따라 화면을 보낸다. (app/login/README.md)
// - 로그인 안 함 + 보호된 화면 → /login?next=원래 주소 (API는 401)
// - 로그인 함 + /login → onboarded면 next(없으면 /), 아니면 /onboarding
import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { afterLoginPath, loginPath, NEXT_PARAM, safeNextPath } from "@/lib/nextPath";

/** 마지막 접속 시각을 1시간 안에 이미 저장했는지 표시하는 쿠키 */
const SEEN_COOKIE = "bingo_seen";

export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet, headers) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value),
          );
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
          // 로그인 쿠키가 담긴 응답이 다른 사람에게 캐시되지 않게 하는 헤더
          Object.entries(headers).forEach(([key, value]) =>
            response.headers.set(key, value),
          );
        },
      },
    },
  );

  // 이 호출이 세션을 확인·갱신한다. 이 줄과 createServerClient 사이에 다른 코드를 넣지 않는다.
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  const { pathname } = request.nextUrl;

  // 마지막 접속 시각 (매칭: 최근 5일 안에 접속한 사람끼리 먼저 묶는다, lib/match/daily.ts)
  // 요청마다 쓰면 느려지니까 1시간에 한 번만: 쓰고 나면 1시간짜리 쿠키를 남긴다
  if (userId && !request.cookies.has(SEEN_COOKIE)) {
    const { error } = await supabase.from("profiles").update({ last_seen_at: new Date().toISOString() }).eq("id", userId);
    if (error) console.warn("[proxy] last_seen_at 저장 실패:", error.message);
    response.cookies.set(SEEN_COOKIE, "1", { maxAge: 60 * 60, httpOnly: true, sameSite: "lax", path: "/" });
  }

  if (!userId && !isPublicPath(pathname)) {
    if (pathname.startsWith("/api/")) {
      return NextResponse.json({ error: "로그인이 필요해요" }, { status: 401 });
    }
    return redirectWithCookies(request, response, loginPath(safeNextPath(pathname + request.nextUrl.search)));
  }

  if (userId && pathname === "/login") {
    const { data: profile } = await supabase
      .from("profiles")
      .select("onboarded")
      .eq("id", userId)
      .maybeSingle();
    const next = safeNextPath(request.nextUrl.searchParams.get(NEXT_PARAM));
    return redirectWithCookies(request, response, afterLoginPath(profile?.onboarded, next));
  }

  // 관리자 화면: admins 테이블에 없는 사람에게는 없는 페이지(404)로 보인다 (화면 안에서도 lib/admin.ts로 한 번 더 확인)
  if (userId && (pathname === "/admin" || pathname.startsWith("/admin/"))) {
    const { data: admin } = await supabase.from("admins").select("user_id").eq("user_id", userId).maybeSingle();
    if (!admin) {
      const url = request.nextUrl.clone();
      url.pathname = "/_hidden"; // 없는 주소 → Next.js 기본 404 화면
      url.search = "";
      return copySession(response, NextResponse.rewrite(url));
    }
  }

  return response;
}

// 로그인 없이 열리는 주소
// - /login: 로그인 화면
// - /auth/...: 구글 로그인 콜백
// - /privacy: 개인정보처리방침 (구글 OAuth 앱 게시에 공개 페이지가 필요)
// - /api/match: Vercel Cron이 부름 (CRON_SECRET으로 따로 보호)
// - /api/dev-activity: 개발 중 배지 (개발 모드에서만 동작, 배포 사이트에서는 404)
// - /api/notify-digest: 하루 1번 알림 메일, Vercel Cron이 부름 (CRON_SECRET으로 따로 보호, 하연 추가)
function isPublicPath(pathname: string) {
  return (
    pathname === "/login" ||
    pathname.startsWith("/auth/") ||
    pathname === "/privacy" ||
    pathname === "/api/match" ||
    pathname.startsWith("/api/match/") ||
    pathname === "/api/notify-digest" ||
    pathname === "/api/dev-activity"
  );
}

// 다른 주소로 보낼 때도 방금 갱신한 로그인 쿠키를 잃지 않게 옮겨 담는다
function redirectWithCookies(request: NextRequest, from: NextResponse, path: string) {
  return copySession(from, NextResponse.redirect(new URL(path, request.nextUrl.origin)));
}

function copySession(from: NextResponse, to: NextResponse) {
  from.cookies.getAll().forEach((cookie) => to.cookies.set(cookie));
  from.headers.forEach((value, key) => {
    if (key.toLowerCase().startsWith("cache-control") || key.toLowerCase() === "expires" || key.toLowerCase() === "pragma") {
      to.headers.set(key, value);
    }
  });
  return to;
}
