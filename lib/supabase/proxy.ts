// proxy.ts(프로젝트 루트)에서 부르는 함수: 요청마다 로그인 세션을 확인하고, 만료가 가까우면 갱신해서 쿠키에 다시 써 준다.
// 그리고 로그인 여부에 따라 화면을 보낸다. (app/login/README.md)
// - 로그인 안 함 + 보호된 화면 → /?login=원래 주소 (홈 피드 위에 로그인 팝업, API는 401)
//   홈 피드 · 게시판 · 글 상세 · 매칭 소개는 로그인 없이 보인다 (isPublicPath). 글쓰기 · 댓글 · 좋아요 등을 누르면 그때 로그인
// - 로그인 함 + 온보딩 안 함 + 보호된 화면 → /onboarding?next=원래 주소
// - 로그인 함 + /login → onboarded면 next(없으면 /), 아니면 /onboarding?next=
//   (계정이 지워져 프로필이 없으면 남은 로그인을 지우고 로그인 화면)
import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { afterLoginPath, loginPopupPath, NEXT_PARAM, onboardingPath, safeNextPath } from "@/lib/nextPath";
import { isPublicPath } from "@/lib/publicPaths"; // 로그인 없이 열리는 주소 목록

/** 마지막 접속 시각을 1시간 안에 이미 저장했는지 표시하는 쿠키 */
const SEEN_COOKIE = "bingo_seen";
/** 온보딩을 끝낸 계정 id. 보호된 화면마다 DB를 다시 보지 않으려고 남긴다 (값이 지금 계정과 다르면 다시 확인) */
const ONBOARDED_COOKIE = "bingo_onboarded";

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
    // 홈 피드 위에 로그인 팝업 (전체 로그인 화면 대신, 12/28)
    return redirectWithCookies(request, response, loginPopupPath(safeNextPath(pathname + request.nextUrl.search)));
  }

  // 온보딩(닉네임 정하기)을 안 끝낸 사람이 보호된 화면에 오면 온보딩부터. 끝나면 원래 화면으로
  if (userId && needsOnboardingCheck(pathname) && request.cookies.get(ONBOARDED_COOKIE)?.value !== userId) {
    const { data: profile, error } = await supabase.from("profiles").select("onboarded").eq("id", userId).maybeSingle();
    if (!error && profile?.onboarded) {
      response.cookies.set(ONBOARDED_COOKIE, userId, { maxAge: 60 * 60 * 24 * 365, httpOnly: true, sameSite: "lax", path: "/" });
    } else if (!error && profile) {
      return redirectWithCookies(request, response, onboardingPath(safeNextPath(pathname + request.nextUrl.search)));
    }
  }

  if (userId && pathname === "/login") {
    const { data: profile, error } = await supabase
      .from("profiles")
      .select("onboarded")
      .eq("id", userId)
      .maybeSingle();
    // 지워진 계정의 로그인이 브라우저에 남은 경우: 토큰은 아직 유효해서 로그인으로 보이지만 계정이 없다.
    // 그대로 /onboarding으로 보내면 화면은 "로그인 안 함"이라 다시 /login으로 보내서 무한 반복된다.
    // 그래서 남은 로그인을 지우고 로그인 화면을 그대로 보여 준다. (조회 오류일 때는 로그아웃시키지 않는다)
    if (!error && !profile) {
      await supabase.auth.signOut({ scope: "local" });
      return response;
    }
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

// 온보딩을 끝냈는지 확인할 화면: 로그인 없이 열리는 화면 · 온보딩 · API · 로그인 처리는 빼고 나머지 전부
function needsOnboardingCheck(pathname: string) {
  return (
    !isPublicPath(pathname) &&
    pathname !== "/onboarding" &&
    !pathname.startsWith("/api/") &&
    !pathname.startsWith("/auth/")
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
