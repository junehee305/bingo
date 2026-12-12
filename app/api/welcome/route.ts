// 가입 환영 메일 API (담당: 준희, 12/12). 온보딩 완료 화면(app/onboarding/Done.tsx)이 POST로 부른다.
// Server Action이 아니라 API로 둔 이유: Server Action 안에서 로그인 쿠키가 갱신되면 Next.js가 지금 페이지(/onboarding)를
// 서버에서 다시 그리는데, 온보딩을 마친 사람은 /onboarding에서 홈으로 보내져서 완료 화면이 사라졌다.
// 받는 주소는 브라우저가 보낸 값이 아니라 서버가 확인한 로그인 계정의 이메일만 쓴다.
// 온보딩을 마친, 가입 하루 안 된 계정만 보낸다 (반복 발송 방지). 테스트 계정(example.com)은 보내지 않는다.
import type { NextRequest } from "next/server";
import { sendWelcomeMail } from "@/lib/notifications/welcome";
import { createClient } from "@/lib/supabase/server";

const NEW_ACCOUNT_MS = 24 * 60 * 60 * 1000;

export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return Response.json({ ok: false, reason: "login" }, { status: 401 });

  const email = user.email;
  if (!email || email.endsWith("@example.com")) return Response.json({ ok: false, reason: "no-email" });

  const { data: profile } = await supabase
    .from("profiles")
    .select("nickname, onboarded, created_at")
    .eq("id", user.id)
    .single();
  if (!profile?.onboarded) return Response.json({ ok: false, reason: "not-onboarded" });
  if (Date.now() - new Date(profile.created_at).getTime() > NEW_ACCOUNT_MS) {
    return Response.json({ ok: false, reason: "old-account" });
  }

  try {
    await sendWelcomeMail({ to: email, nickname: profile.nickname ?? "회원", siteUrl: request.nextUrl.origin });
    return Response.json({ ok: true });
  } catch (e) {
    console.error("[api/welcome] 환영 메일 실패:", e instanceof Error ? e.message : e);
    return Response.json({ ok: false, reason: "send-failed" }, { status: 500 });
  }
}
