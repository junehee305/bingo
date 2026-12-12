// 새로 매칭된 사람에게 알림 메일 (담당: 준희). 관리자 매칭 버튼들이 같이 쓴다 (actions.ts, ownerActions.ts).
// "use server" 파일이 아니라서 화면에서 직접 부를 수 없다 (관리자 확인을 마친 Server Action 안에서만 부른다)
import type { DigestResult } from "@/lib/notifications/digest";
import { sendDailyDigest } from "@/lib/notifications/digest";
import { SITE_URL } from "@/lib/siteUrl";

/** 새로 매칭된 사람에게만 "오늘의 매칭이 도착했어요" 메일 (다른 읽지 않은 알림도 아래에 같이). 메일만 실패하면 mailError (매칭은 이미 저장됨) */
export async function mailNewlyMatched(userIds: string[]): Promise<{ mail?: DigestResult; mailError?: string }> {
  if (userIds.length === 0) return {};
  try {
    return { mail: await sendDailyDigest(SITE_URL, { onlyUsers: userIds, matchMail: true }) };
  } catch (e) {
    console.error("[admin/matches] 알림 메일", e);
    return { mailError: "매칭은 만들었지만 알림 메일을 보내지 못했어요. 오후 6시 알림 메일 때 다시 보내요." };
  }
}

/** 메일 결과 한 줄: "알림 메일 3통 보냄 · 테스트 계정 2명 건너뜀" */
export function mailText(res: { mail?: DigestResult; mailError?: string }): string {
  if (res.mailError) return res.mailError;
  const m = res.mail;
  if (!m) return "";
  return `알림 메일 ${m.sent}통 보냄${m.skipped ? ` · 테스트 계정 ${m.skipped}명 건너뜀` : ""}${m.failed ? ` · 실패 ${m.failed}명` : ""}`;
}
