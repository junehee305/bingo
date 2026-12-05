// 매칭 요약 문장 (담당: 준희). matches.ai_summary에 저장된다.
// v1: 템플릿 문장. Anthropic 키를 받으면 이 함수 안에서 Claude를 부르고, 실패하면 지금 템플릿으로 대신한다.
import { RATING_LABEL } from "@/lib/types";
import type { MatchPlan } from "./engine";

export type SummaryContext = {
  title: string; // 대표 작품 제목
  nicknameA: string;
  nicknameB: string;
};

export async function summarizeMatch(plan: MatchPlan, ctx: SummaryContext): Promise<string> {
  return templateSummary(plan, ctx);
}

export function templateSummary(plan: MatchPlan, { title, nicknameA, nicknameB }: SummaryContext): string {
  if (plan.match_type === "common") {
    return `「${title}」, 두 분 모두 '${RATING_LABEL[plan.rating_a]}'고 봤어요. 어떤 점이 그랬는지 나눠 보세요.`;
  }
  return `「${title}」, ${nicknameA}님은 '${RATING_LABEL[plan.rating_a]}', ${nicknameB}님은 '${RATING_LABEL[plan.rating_b]}'. 같은 작품을 다르게 본 두 분이에요.`;
}
