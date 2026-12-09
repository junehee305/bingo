"use server";
// 오늘의 매칭 테스트 도구 (담당: 준희). Server Action: 화면에서 부르지만 서버에서 실행된다.
// 로컬 개발 서버(npm run dev)에서만 동작한다. 배포 사이트에서는 버튼도 안 보이고, 불러도 거절한다.
// ⚠️ 로컬도 배포 사이트와 같은 Supabase DB를 쓴다. 여기서 바꾼 매칭은 배포 사이트에도 그대로 반영된다.
// matches에는 수정 · 삭제 보안 규칙이 없어서 서비스 키로 바꾼다.
import { refresh } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { AI_MATCH_TYPES, runDailyMatching } from "@/lib/match/daily";
import { DAY_MS } from "@/lib/match/time";

type Result = { ok: true; message: string } | { ok: false; error: string };

/** "다음 날 오후 6시로 넘기기": 모든 AI 매칭의 만든 시각을 하루 앞당겨서(어제 매칭으로 만들고)
 *  하루 1번 전체 매칭을 바로 한 번 더 돌린다. 매일 6시에 새 매칭이 오는 걸 기다리지 않고 확인하는 용도. */
export async function devNextDay(): Promise<Result> {
  const guard = await devGuard();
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

  try {
    const result = await runDailyMatching();
    refresh(); // 화면을 새 매칭으로 다시 그린다
    return { ok: true, message: `하루가 지났어요. 새 매칭 ${result.count}개를 만들었어요.` };
  } catch (e) {
    console.error("[match/devNextDay]", e);
    return { ok: false, error: "새 매칭을 만들지 못했어요. 터미널 로그를 확인해 주세요." };
  }
}

/** "전체 매칭 기록 삭제": 모든 사람의 AI 매칭과 그 채팅방 · 메시지를 지운다 (되돌릴 수 없음).
 *  프로필에서 연 대화(direct)는 남긴다. */
export async function devClearAllMatches(): Promise<Result> {
  const guard = await devGuard();
  if (guard) return guard;

  const { error, count } = await createAdminClient()
    .from("matches")
    .delete({ count: "exact" })
    .in("match_type", AI_MATCH_TYPES);
  if (error) return { ok: false, error: "지우지 못했어요." };

  refresh();
  return { ok: true, message: `매칭 기록 ${count ?? 0}개를 지웠어요.` };
}

/** 로컬 개발 서버 + 로그인한 사람만 */
async function devGuard(): Promise<Result | null> {
  if (process.env.NODE_ENV === "production") return { ok: false, error: "로컬 개발 서버에서만 쓸 수 있어요." };
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims?.sub) return { ok: false, error: "로그인이 필요해요." };
  return null;
}
