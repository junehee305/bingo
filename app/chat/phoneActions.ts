"use server";
// 휴대폰 인증 (담당: 남길). 채팅을 처음 열 때 문자로 받은 번호를 확인한다 (화면: PhoneVerify.tsx).
// 번호와 인증 여부는 Supabase 로그인 계정(auth.users.phone, phone_confirmed_at)에 저장된다. 우리 테이블에는 저장하지 않는다.
import { createClient as createSupabase } from "@supabase/supabase-js";
import { revalidatePath } from "next/cache";
import { CODE_LENGTH, toKoreanPhone } from "./phone";
import { createClient, getMyId, isPhoneVerified } from "./queries";

type SendResult = { ok: true; verified: boolean } | { ok: false; error: string };
type ConfirmResult = { ok: true } | { ok: false; error: string };

const RETRY = "잠시 후 다시 시도해 주세요.";

/** 인증번호 문자 보내기. 이미 인증한 계정이면 보내지 않고 verified: true (다른 기기에서 먼저 인증한 경우 등) */
export async function sendPhoneCode(input: string): Promise<SendResult> {
  const phone = toKoreanPhone(input);
  if (!phone) return { ok: false, error: "휴대폰 번호를 다시 확인해 주세요." };
  if (!(await getMyId())) return { ok: false, error: "로그인이 필요해요." };
  if (await isPhoneVerified()) {
    revalidatePath("/", "layout");
    return { ok: true, verified: true };
  }

  const supabase = await createClient();
  // Supabase는 인증번호를 확인할 때 "이 번호로 인증 중인 계정"을 찾는다. 같은 번호로 인증하다 만 다른 계정이 있으면
  // 그 계정이 잡힐 수 있어서, 보내기 전에 비운다 → 마지막에 요청한 사람만 남는다 (20261227_namgil_phone_verify_1_function.sql)
  const { error: clearError } = await supabase.rpc("clear_pending_phone", { p_phone: phone });
  if (clearError) {
    console.error("[phone] 이전 인증 시도 비우기 실패:", clearError.message);
    return { ok: false, error: `인증번호를 보내지 못했어요. ${RETRY}` };
  }

  const { error } = await supabase.auth.updateUser({ phone });
  if (!error) return { ok: true, verified: false };

  switch (error.code) {
    case "phone_exists":
      return { ok: false, error: "이미 다른 계정에서 인증한 번호예요." };
    case "over_sms_send_rate_limit":
    case "over_request_rate_limit":
      return { ok: false, error: `문자를 너무 자주 요청했어요. ${RETRY}` };
    case "validation_failed":
      return { ok: false, error: "휴대폰 번호를 다시 확인해 주세요." };
    default:
      console.error("[phone] 인증번호 보내기 실패:", error.code, error.message);
      return { ok: false, error: `인증번호를 보내지 못했어요. ${RETRY}` };
  }
}

/** 인증번호 확인 → 성공하면 채팅 화면을 새로 그린다 */
export async function confirmPhoneCode(input: string, code: string): Promise<ConfirmResult> {
  const phone = toKoreanPhone(input);
  const token = code.trim();
  if (!phone || token.length !== CODE_LENGTH || /\D/.test(token)) return { ok: false, error: `인증번호 ${CODE_LENGTH}자리를 입력해 주세요.` };
  const myId = await getMyId();
  if (!myId) return { ok: false, error: "로그인이 필요해요." };

  // 확인에 성공하면 Supabase가 "번호로 찾은 계정"의 새 로그인을 돌려준다. 만에 하나 내 계정이 아니어도
  // 그 로그인이 내 브라우저 쿠키에 들어오지 않게, 쿠키와 연결되지 않은 일회용 연결로 확인한다.
  const oneTime = createSupabase(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  const { data, error } = await oneTime.auth.verifyOtp({ phone, token, type: "phone_change" });
  if (error) {
    switch (error.code) {
      case "otp_expired": // 틀린 번호와 시간이 지난 번호를 Supabase가 구분해 주지 않는다
        return { ok: false, error: "인증번호가 틀렸거나 시간이 지났어요. 다시 확인하거나 새로 받아 주세요." };
      case "over_request_rate_limit":
        return { ok: false, error: `너무 여러 번 시도했어요. ${RETRY}` };
      default:
        console.error("[phone] 인증번호 확인 실패:", error.code, error.message);
        return { ok: false, error: `확인하지 못했어요. ${RETRY}` };
    }
  }
  await oneTime.auth.signOut({ scope: "local" }).catch(() => {}); // 일회용 로그인만 정리 (내 로그인은 그대로)

  if (data.user?.id !== myId) {
    console.error("[phone] 다른 계정이 인증됨");
    return { ok: false, error: "인증하지 못했어요. 인증번호를 새로 받아 주세요." };
  }
  revalidatePath("/", "layout");
  return { ok: true };
}
