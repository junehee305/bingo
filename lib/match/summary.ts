// 매칭 요약 문장 (담당: 준희). matches.ai_summary에 저장된다.
// Claude가 "두 분은 ~" 톤으로 쓰고, 실패하면 같은 톤의 템플릿 문장으로 대신한다.
// 톤 규칙: 닉네임을 부르지 않는다(카드에 이미 상대 닉네임이 보임) · 친근한 해요체 · 짧게
import { askClaude } from "@/lib/claude";
import { RATING_LABEL, type Rating } from "@/lib/types";
import type { MatchPlan } from "./engine";

export type SummaryContext = {
  title: string | null; // 대표 작품 제목 (취향 매칭이면 null)
  postA?: string | null; // 그 작품에 쓴 글 (있으면)
  postB?: string | null;
  tasteA?: string | null; // 취향 한 줄 요약 (취향 매칭용)
  tasteB?: string | null;
};

const SYSTEM = `너는 감상 공유 앱 BINGO에서 오늘 매칭된 두 사람에게 보여 줄 짧은 소개 문장을 쓴다.
규칙:
- "두 분은"으로 시작한다.
- 친근한 해요체로, 1~2문장, 80자 안팎.
- 닉네임이나 "○○님" 같은 호칭을 쓰지 않는다. A, B 같은 기호도 쓰지 않는다.
- 평가 점수 숫자(5, 3, 1)를 쓰지 않는다.
- 두 사람이 대화를 시작하고 싶어지게 끝낸다.
- 따옴표나 설명 없이 문장만 출력한다.`;

export async function summarizeMatch(plan: MatchPlan, ctx: SummaryContext): Promise<string> {
  const text = await askClaude({ system: SYSTEM, prompt: material(plan, ctx), maxTokens: 1500 });
  return text ? text.replace(/^["'「]|["'」]$/g, "").trim() : templateSummary(plan, ctx);
}

/** Claude에게 넘기는 재료 (글은 200자까지만) */
function material(plan: MatchPlan, ctx: SummaryContext): string {
  const cut = (s?: string | null) => (s ? s.slice(0, 200) : "없음");
  const rating = (r: Rating | null) => (r ? RATING_LABEL[r] : "평가 없음");

  if (plan.match_type === "taste") {
    return [
      "매칭 종류: 비슷한 취향 (같이 본 작품은 아직 없음)",
      `겹치는 취향 태그: ${plan.shared_tags?.length ? plan.shared_tags.join(", ") : "없음 (취향 요약을 보고 통할 만한 점을 찾아 줘)"}`,
      `첫 번째 사람 취향: ${cut(ctx.tasteA)}`,
      `두 번째 사람 취향: ${cut(ctx.tasteB)}`,
    ].join("\n");
  }
  return [
    `매칭 종류: ${plan.match_type === "different" ? "다른 평가 (같은 작품을 다르게 봄)" : "같은 평가 (같은 작품을 똑같이 봄)"}`,
    `작품: 「${ctx.title ?? "작품"}」`,
    `첫 번째 사람 평가: ${rating(plan.rating_a)} / 감상글: ${cut(ctx.postA)}`,
    `두 번째 사람 평가: ${rating(plan.rating_b)} / 감상글: ${cut(ctx.postB)}`,
  ].join("\n");
}

/** Claude를 못 쓸 때 대신 쓰는 문장 (같은 톤) */
export function templateSummary(plan: MatchPlan, { title }: SummaryContext): string {
  if (plan.match_type === "taste") {
    const tags = plan.shared_tags?.slice(0, 2) ?? [];
    return tags.length
      ? `두 분은 ${tags.join("·")} 취향이 닮았어요. 요즘 본 작품 이야기부터 나눠 보세요.`
      : "두 분은 아직 같이 본 작품은 없지만 취향이 통할 것 같아요. 서로 인생 작품을 추천해 보세요.";
  }
  if (plan.match_type === "common" && plan.rating_a) {
    return `두 분은 「${title}」에 똑같이 '${RATING_LABEL[plan.rating_a]}'를 골랐어요. 어떤 점이 그랬는지 나눠 보세요.`;
  }
  return `두 분은 「${title}」 평가가 갈렸어요. 어디서 다르게 봤는지 이야기해 보세요.`;
}
