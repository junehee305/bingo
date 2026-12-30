// 글쓰기 질문 · 예시 문구 (담당: 남길). 새 글 쓰기 화면(PostForm)과 저장(actions)이 같이 쓴다.
// 문구를 바꾸거나 더할 때는 이 파일만 고치면 된다. 이미 쓴 글에는 그때의 질문 글자가 posts.question에 남아 있어서 바뀌지 않는다.
// 예시 문구는 어느 작품에나 맞는 말로 쓴다 (특정 장면을 지어내지 않기).
import type { Rating } from "@/lib/types";

/** 평가마다 고를 수 있는 질문 (안 골라도 된다). DB 제한: 100자까지 */
export const WRITE_QUESTIONS: Record<Rating, string[]> = {
  5: [
    "가장 기억에 남는 장면은?",
    "이 작품을 좋아하는 첫 번째 이유는 ...",
    "보고 나서 달라진 생각이 있나요?",
    "누구에게 추천하고 싶나요?",
  ],
  3: [
    "기대와 달랐던 점이 있나요?",
    "살짝 아쉬운 부분이 있나요?",
    "좋았던 점을 하나만 골라보면?",
    "어떻게 바뀌면 더 좋았을까요?",
  ],
  1: [
    "가장 아쉬웠던 점은?",
    "주인공의 행동 중 납득할 수 없는 건...",
    "어디서부터 마음이 식었나요?",
    "어떻게 바뀌면 좋았을까요?",
  ],
};

/** 질문을 안 골랐을 때 입력칸 안에 보이는 예시 문구 */
const EXAMPLE: Record<Rating, string> = {
  5: "예: 다 보고 나서도 여운이 오래 남았어요.",
  3: "예: 초반은 좋았는데 후반으로 갈수록 아쉬웠어요.",
  1: "예: 주인공의 심리가 이해가 안 갔어요.",
};

/** 입력칸 안 문구: 질문이 있으면 답하기 문구, 없으면 평가에 맞는 예시, 평가 전이면 작품 이름으로 묻기 */
export function contentPlaceholder(workTitle: string | null, rating: Rating | null, question: string | null) {
  if (question) return "생각을 남겨 보세요";
  if (rating) return EXAMPLE[rating];
  return workTitle ? `${workTitle}, 어떻게 보셨나요?` : "";
}

/** 우리가 만든 질문인지 (아무 글자나 질문으로 저장되지 않게 서버가 확인) */
export function isWriteQuestion(question: string) {
  return Object.values(WRITE_QUESTIONS).some((list) => list.includes(question));
}
