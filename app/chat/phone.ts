// 휴대폰 번호 다루기 (담당: 남길). 인증 화면(PhoneVerify)과 Server Action(phoneActions)이 같이 쓴다.

/** 인증번호 자릿수 (Supabase > Authentication > Phone의 "SMS OTP Length"와 같아야 한다) */
export const CODE_LENGTH = 6;
/** 다시 보내기까지 기다리는 시간(초). Supabase의 문자 재발송 간격(기본 60초)과 같게 둔다 */
export const RESEND_SECONDS = 60;

/** 입력한 번호를 국제 형식으로: "010-1234-5678" → "+821012345678". 한국 휴대폰 번호가 아니면 null */
export function toKoreanPhone(input: string): string | null {
  let digits = input.replace(/\D/g, "");
  if (digits.startsWith("82")) digits = digits.slice(2).replace(/^0?/, "0"); // 자동 완성이 +82 10-…으로 채운 경우
  if (!/^(010\d{8}|01[16789]\d{7,8})$/.test(digits)) return null;
  return `+82${digits.slice(1)}`;
}
