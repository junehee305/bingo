// 매칭 대화거리 (담당: 준희). matches.ai_summary에 저장되고, 매칭 카드에 "이런 얘기는 어떤가요?"로 보인다.
// 매칭 종류(같은 평가 · 취향 · 랜덤 등)는 화면에 보여 주지 않는다. 대신 두 사람의 실제 데이터로 첫 대화거리를 던져 준다.
// Claude가 "두 분은 ~" 톤으로 쓰고, 실패하면 같은 톤의 템플릿 문장으로 대신한다.
// 톤 규칙: 닉네임을 부르지 않는다(카드에 이미 상대 닉네임이 보임) · 친근한 해요체 · 짧게 · 재료에 없는 공통점은 지어내지 않는다
import { askClaude } from "@/lib/claude";
import { RATING_LABEL, type Rating } from "@/lib/types";
import type { MatchPlan } from "./engine";

export type SummaryContext = {
  title: string | null; // 대표 작품 제목 (작품 매칭이 아니면 null)
  postA?: string | null; // 그 작품에 쓴 글 (있으면)
  postB?: string | null;
  tasteA?: string | null; // 취향 요약 (있으면)
  tasteB?: string | null;
  worksA?: string[]; // 최근 평가한 작품 제목 (랜덤 매칭 재료)
  worksB?: string[];
};

/** 대화거리 문장 규칙. 취향 짝을 고를 때(lib/match/taste.ts pickTastePairs)도 같은 규칙으로 쓴다 */
export const SUMMARY_RULES = `- "두 분은"으로 시작한다.
- 친근한 해요체로, 1~2문장, 80자 안팎.
- 두 사람의 실제 공통점이나 차이(재료에 있는 것만)를 짚고, 바로 꺼낼 수 있는 구체적인 질문이나 제안으로 끝낸다.
- 재료에 없는 공통점을 지어내지 않는다. 겹치는 게 없으면 없다고 솔직하게 말하고, 서로를 알아갈 질문을 제안한다.
- "매칭 종류", "같은 평가", "비슷한 취향" 같은 분류 이름을 쓰지 않는다.
- 닉네임이나 "○○님" 같은 호칭을 쓰지 않는다. A, B 같은 기호도 쓰지 않는다.
- 평가 점수 숫자(5, 3, 1)를 쓰지 않는다.
- 가운데점(·)을 쓰지 않는다. 나열은 쉼표로 한다.
- 따옴표나 설명 없이 문장만 출력한다.`;

const SYSTEM = `너는 감상 공유 앱 BINGO에서 오늘 매칭된 두 사람에게 첫 대화거리를 던져 준다.
규칙:
${SUMMARY_RULES}`;

export async function summarizeMatch(plan: MatchPlan, ctx: SummaryContext): Promise<string> {
  const text = await askClaude({ system: SYSTEM, prompt: material(plan, ctx), maxTokens: 1500 });
  return text ? text.replace(/^["'「]|["'」]$/g, "").trim() : templateSummary(plan, ctx);
}

/** Claude에게 넘기는 재료 (글은 200자까지만) */
function material(plan: MatchPlan, ctx: SummaryContext): string {
  const cut = (s?: string | null) => (s ? s.slice(0, 200) : "없음");
  const rating = (r: Rating | null) => (r ? RATING_LABEL[r] : "평가 없음");
  const works = (list?: string[]) => (list?.length ? list.map((t) => `「${t}」`).join(", ") : "없음");

  // 취향 짝은 보통 짝지을 때 대화거리를 같이 받는다 (plan.ai_summary). 그게 비어 있을 때만 여기로 온다
  if (plan.match_type === "taste") {
    return [
      "두 사람의 관계: 같이 본 작품은 없지만 취향이 맞음",
      `첫 번째 사람 취향: ${cut(ctx.tasteA)} / 최근 평가한 작품: ${works(ctx.worksA)}`,
      `두 번째 사람 취향: ${cut(ctx.tasteB)} / 최근 평가한 작품: ${works(ctx.worksB)}`,
    ].join("\n");
  }
  if (plan.match_type === "random") {
    return [
      "두 사람의 관계: 같이 본 작품이 아직 없음",
      `첫 번째 사람 취향: ${cut(ctx.tasteA)} / 최근 평가한 작품: ${works(ctx.worksA)}`,
      `두 번째 사람 취향: ${cut(ctx.tasteB)} / 최근 평가한 작품: ${works(ctx.worksB)}`,
    ].join("\n");
  }
  return [
    `두 사람의 관계: 같은 작품을 봄 (${plan.match_type === "common" ? "평가도 같음" : "평가는 다름"})`,
    `작품: 「${ctx.title ?? "작품"}」`,
    `첫 번째 사람 평가: ${rating(plan.rating_a)} / 감상글: ${cut(ctx.postA)}`,
    `두 번째 사람 평가: ${rating(plan.rating_b)} / 감상글: ${cut(ctx.postB)}`,
  ].join("\n");
}

/** Claude를 못 쓸 때 대신 쓰는 문장 (같은 톤) */
export function templateSummary(plan: MatchPlan, { title }: SummaryContext): string {
  if (plan.match_type === "taste") {
    return "두 분은 작품 취향이 잘 맞을 것 같아요. 요즘 오래 생각난 작품을 서로 추천해 보세요.";
  }
  if (plan.match_type === "random") {
    return "두 분은 아직 겹치는 작품이 없어요. 서로의 인생작을 하나씩 소개해 보세요.";
  }
  if (plan.match_type === "common" && plan.rating_a) {
    return `두 분 다 「${title}」를 '${RATING_LABEL[plan.rating_a]}'고 했어요. 제일 기억에 남는 장면이 뭐였는지 물어보세요.`;
  }
  return `두 분은 「${title}」를 다르게 보셨어요. 어떤 장면에서 생각이 갈렸는지 이야기해 보세요.`;
}
