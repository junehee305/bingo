// 구글 로그인 후 돌아오는 주소 (/auth/callback). 화면 없이 처리만 하고 다음 화면으로 보낸다.
// 1. 주소의 code로 로그인 세션을 만든다 (쿠키에 저장)
// 2. 온보딩을 안 했으면 /onboarding, 했으면 원래 가려던 화면, 없으면 / (이메일 로그인과 같은 규칙)
//    가려던 화면은 구글 버튼이 쿠키(bingo_next)에 담아 둔다 (lib/nextPath.ts)
// 3. 실패하면 /login?error=google → 로그인 화면의 구글 버튼 위에 안내가 뜬다
// proxy.ts에서 /auth/... 는 로그인 없이 열리게 되어 있다 (lib/supabase/proxy.ts의 isPublicPath)
import { NextResponse, type NextRequest } from "next/server";
import { afterLoginPath, loginPath, NEXT_COOKIE, safeNextPath } from "@/lib/nextPath";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get("code");
  const next = safeNextPath(request.cookies.get(NEXT_COOKIE)?.value);

  if (code) {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error && data.user) {
      const { data: profile } = await supabase
        .from("profiles")
        .select("onboarded")
        .eq("id", data.user.id)
        .maybeSingle();
      const response = NextResponse.redirect(`${origin}${afterLoginPath(profile?.onboarded, next)}`);
      response.cookies.delete(NEXT_COOKIE);
      return response;
    }
    console.error("[auth/callback] 구글 로그인 세션 만들기 실패:", error?.message);
  } else {
    // 사용자가 구글 화면에서 취소했거나, 구글이 오류를 돌려준 경우
    console.warn("[auth/callback] code 없음:", searchParams.get("error_description") ?? "unknown");
  }

  // 다시 시도해도 가려던 화면으로 가도록 next를 같이 돌려준다
  const loginUrl = new URL(loginPath(next), origin);
  loginUrl.searchParams.set("error", "google");
  return NextResponse.redirect(loginUrl);
}
