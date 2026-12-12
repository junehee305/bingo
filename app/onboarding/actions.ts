"use server";
// 온보딩 서버 기능 (담당: 준희, 12/12). Server Action: 화면에서 부르지만 서버에서 실행된다.
import { headers } from "next/headers";
import { sendWelcomeMail } from "@/lib/notifications/welcome";
import { createClient } from "@/lib/supabase/server";

const NEW_ACCOUNT_MS = 24 * 60 * 60 * 1000;

/** 온보딩을 마친 사람에게 환영 메일 1통 (lib/notifications/welcome.ts).
 *  받는 주소는 브라우저가 보낸 값이 아니라 서버가 확인한 로그인 계정의 이메일만 쓴다.
 *  실패해도 온보딩은 이미 끝난 상태다 → 화면은 결과에 따라 안내 문구만 바꾼다 */
export async function sendWelcome(): Promise<{ ok: boolean }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const email = user?.email;
  if (!user || !email || email.endsWith("@example.com")) return { ok: false }; // 테스트 계정(example.com)은 보내지 않는다

  const { data: profile } = await supabase
    .from("profiles")
    .select("nickname, onboarded, created_at")
    .eq("id", user.id)
    .single();
  // 온보딩을 마친 뒤에만, 가입한 지 하루 안에만 (이 함수를 여러 번 불러 메일을 반복해서 보내지 못하게)
  if (!profile?.onboarded) return { ok: false };
  if (Date.now() - new Date(profile.created_at).getTime() > NEW_ACCOUNT_MS) return { ok: false };

  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const proto = h.get("x-forwarded-proto") ?? (host?.startsWith("localhost") ? "http" : "https");
  const siteUrl = host ? `${proto}://${host}` : "https://pulse-bingo.vercel.app";

  try {
    await sendWelcomeMail({ to: email, nickname: profile.nickname ?? "회원", siteUrl });
    return { ok: true };
  } catch (e) {
    console.error("[onboarding] 환영 메일 실패:", e instanceof Error ? e.message : e);
    return { ok: false };
  }
}
