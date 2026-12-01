"use client";
// 구글 로그인 버튼 (담당: 하연) — 로그인 화면(app/login/page.tsx)에 이미 끼워져 있다.
// 지금은 아무것도 보여 주지 않는다(null). 이 파일만 채우면 로그인 화면에 버튼이 나타난다.
//
// 구현 순서 (app/auth/README.md 참고):
// 1. Supabase 대시보드 > Authentication > Sign In / Providers > Google 켜기 (Google Cloud에서 OAuth 클라이언트 만들기)
// 2. 버튼 클릭 → createClient().auth.signInWithOAuth({
//      provider: "google",
//      options: { redirectTo: `${window.location.origin}/auth/callback` },
//    })
// 3. app/auth/callback/route.ts에서 로그인 완료 처리 후 onboarded 여부에 따라 이동
export default function GoogleLoginButton() {
  return null;
}
