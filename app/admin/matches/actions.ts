"use server";
// 관리자 매칭 실행 (담당: 준희). Server Action은 화면과 별개로 직접 부를 수 있어서, 함수마다 관리자인지 확인한다.
import { refresh } from "next/cache";
import { getAdminId } from "@/lib/admin";
import { runDailyMatching, type DailyResult } from "@/lib/match/daily";

type Failed = { ok: false; error: string };

/** 미리 보기: 지금 돌리면 누가 누구와 매칭되는지 계산만 한다 (매칭은 저장하지 않음) */
export async function previewMatching(): Promise<{ ok: true; result: DailyResult } | Failed> {
  return run(true);
}

/** 지금 매칭 돌리기: 이번 회차에 아직 매칭이 없는 사람만 짝짓고 저장한다 (Cron이 실패했을 때) */
export async function runMatchingNow(): Promise<{ ok: true; result: DailyResult } | Failed> {
  const done = await run(false);
  if (done.ok) refresh();
  return done;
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
