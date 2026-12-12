"use server";
// 매칭 테스트 도구 (담당: 준희). Server Action: 화면에서 부르지만 서버에서 실행된다.
// 관리자 매칭 화면(/admin/matches)에서 준희 계정에만 보이고, 다른 사람이 불러도 거절한다 (lib/admin.ts getOwnerId).
// ⚠️ 배포 사이트의 실제 DB를 바꾼다. 모든 사람의 매칭이 같이 바뀐다.
// matches에는 수정 · 삭제 보안 규칙이 없어서 서비스 키로 바꾼다.
import { refresh } from "next/cache";
import { getOwnerId } from "@/lib/admin";
import { createAdminClient } from "@/lib/supabase/admin";
import { AI_MATCH_TYPES, runDailyMatching } from "@/lib/match/daily";
import { DAY_MS } from "@/lib/match/time";
import { mailNewlyMatched, mailText } from "./mail";

type Result = { ok: true; message: string } | { ok: false; error: string };

/** "다음 날 오후 6시로 넘기기": 모든 AI 매칭의 만든 시각을 하루 앞당겨서(어제 매칭으로 만들고)
 *  하루 1번 전체 매칭을 바로 한 번 더 돌린다. 매일 6시에 새 매칭이 오는 걸 기다리지 않고 확인하는 용도.
 *  새로 매칭된 사람에게 알림 메일을 보낸다 (누를 때마다 감 · 테스트 계정은 건너뜀). */
export async function ownerNextDay(): Promise<Result> {
  const guard = await ownerGuard();
  if (guard) return guard;

  const admin = createAdminClient();
  const { data, error } = await admin.from("matches").select("id, created_at").in("match_type", AI_MATCH_TYPES);
  if (error) return { ok: false, error: "매칭을 불러오지 못했어요." };

  const shifted = await Promise.all(
    data.map((m) =>
      admin
        .from("matches")
        .update({ created_at: new Date(new Date(m.created_at as string).getTime() - DAY_MS).toISOString() })
        .eq("id", m.id),
    ),
  );
  if (shifted.some((r) => r.error)) return { ok: false, error: "지난 매칭 시각을 옮기지 못했어요." };

  let result;
  try {
    result = await runDailyMatching();
    refresh(); // 화면을 새 매칭으로 다시 그린다
  } catch (e) {
    console.error("[admin/matches] 다음 날로 넘기기", e);
    return { ok: false, error: "새 매칭을 만들지 못했어요. 로그를 확인해 주세요." };
  }
  const mail = mailText(await mailNewlyMatched(result.matchedUserIds));
  return { ok: true, message: `하루가 지났어요. 새 매칭 ${result.count}개를 만들었어요.${mail ? ` ${mail}` : ""}` };
}

/** "전체 매칭 기록 삭제": 모든 사람의 AI 매칭과 그 채팅방 · 메시지를 지운다 (되돌릴 수 없음).
 *  프로필에서 연 대화(direct)는 남긴다. */
export async function ownerClearAllMatches(): Promise<Result> {
  const guard = await ownerGuard();
  if (guard) return guard;

  const { error, count } = await createAdminClient()
    .from("matches")
    .delete({ count: "exact" })
    .in("match_type", AI_MATCH_TYPES);
  if (error) return { ok: false, error: "지우지 못했어요." };

  refresh();
  return { ok: true, message: `매칭 기록 ${count ?? 0}개를 지웠어요.` };
}

/** 준희 계정만 */
async function ownerGuard(): Promise<Result | null> {
  if (!(await getOwnerId())) return { ok: false, error: "준희 계정에서만 쓸 수 있어요." };
  return null;
}
