"use server";
// 관리자 매칭 실행 (담당: 준희). Server Action은 화면과 별개로 직접 부를 수 있어서, 함수마다 관리자인지 확인한다.
import { refresh } from "next/cache";
import { headers } from "next/headers";
import { getAdminId } from "@/lib/admin";
import { runDailyMatching, type DailyResult } from "@/lib/match/daily";
import { sendDailyDigest, type DigestResult } from "@/lib/notifications/digest";

type Failed = { ok: false; error: string };
/** mail: 새로 매칭된 사람에게 보낸 알림 메일 결과. 메일만 실패하면 mailError (매칭은 이미 저장됨) */
export type RunResult = { ok: true; result: DailyResult; mail?: DigestResult; mailError?: string };

/** 미리 보기: 지금 돌리면 누가 누구와 매칭되는지 계산만 한다 (매칭은 저장하지 않음, 메일도 안 보냄) */
export async function previewMatching(): Promise<{ ok: true; result: DailyResult } | Failed> {
  return run(true);
}

/**
 * 지금 매칭 돌리기: 이번 회차에 아직 매칭이 없는 사람만 짝짓고 저장한다 (Cron이 실패했을 때).
 * 저장한 뒤 새로 매칭된 사람에게만 알림 메일을 보낸다 (lib/notifications/digest.ts).
 */
export async function runMatchingNow(): Promise<RunResult | Failed> {
  const done = await run(false);
  if (!done.ok) return done;
  refresh();
  if (done.result.matchedUserIds.length === 0) return done;

  try {
    const mail = await sendDailyDigest(await siteOrigin(), { onlyUsers: done.result.matchedUserIds });
    return { ...done, mail };
  } catch (e) {
    console.error("[admin/matches] 알림 메일", e);
    return { ...done, mailError: "매칭은 만들었지만 알림 메일을 보내지 못했어요. 오후 6시 알림 메일 때 다시 보내요." };
  }
}

async function run(dry: boolean): Promise<{ ok: true; result: DailyResult } | Failed> {
  if (!(await getAdminId())) return { ok: false, error: "관리자만 쓸 수 있어요." };
  try {
    return { ok: true, result: await runDailyMatching({ dry }) };
  } catch (e) {
    console.error("[admin/matches]", e);
    return { ok: false, error: "매칭을 계산하지 못했어요. 잠시 후 다시 시도해 주세요." };
  }
}

/** 메일 속 링크에 쓸 사이트 주소 (지금 접속한 주소 그대로: 배포 사이트면 배포 주소, 로컬이면 localhost) */
async function siteOrigin() {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const proto = h.get("x-forwarded-proto") ?? (host?.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}
