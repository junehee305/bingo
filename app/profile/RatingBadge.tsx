// 평가 표시: 표정 아이콘 + 글자, 같은 색 (담당: 하연)
// 좋아요 = 웃는 얼굴(초록) / 그저 그래요 = 무표정(회색) / 별로예요 = 찡그린 얼굴(빨강)
import { RATING_LABEL, type Rating } from "@/lib/types";

const COLOR: Record<Rating, string> = {
  5: "text-emerald-700 dark:text-emerald-400",
  3: "text-zinc-500 dark:text-zinc-400",
  1: "text-rose-700 dark:text-rose-400",
};

// 입 모양만 다르다 (눈과 얼굴 테두리는 같음)
const MOUTH: Record<Rating, string> = {
  5: "M8 14.5c1 1.3 2.3 2 4 2s3-.7 4-2", // 웃음
  3: "M8.5 15.5h7", // 무표정
  1: "M8 16.5c1-1.3 2.3-2 4-2s3 .7 4 2", // 찡그림
};

/** 평가 전 표시: 표정 아이콘과 같은 14px 동그라미 + 같은 선 굵기, 회색 */
export function UnratedIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="14"
      height="14"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      aria-hidden
      className="shrink-0 text-zinc-400 dark:text-zinc-500"
    >
      <circle cx="12" cy="12" r="9.5" />
      <path d="M12 7.5v9M7.5 12h9" />
    </svg>
  );
}

function Face({ rating }: { rating: Rating }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="14"
      height="14"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      aria-hidden
      className="shrink-0"
    >
      <circle cx="12" cy="12" r="9.5" />
      <circle cx="9" cy="10" r="0.6" fill="currentColor" />
      <circle cx="15" cy="10" r="0.6" fill="currentColor" />
      <path d={MOUTH[rating]} />
    </svg>
  );
}

/** 표정 아이콘만 (글자 없이). 좁은 곳(게시판 작품 그리드)에서 쓴다 */
export function RatingIcon({ rating }: { rating: Rating }) {
  return (
    <span className={`inline-flex ${COLOR[rating]}`} title={`내 평가: ${RATING_LABEL[rating]}`}>
      <Face rating={rating} />
      <span className="sr-only">내 평가: {RATING_LABEL[rating]}</span>
    </span>
  );
}

/** 표정 + 글자. 좁은 칸에서 글자가 두 줄이 되어도 표정은 첫 줄에 맞춘다 (줄 높이 16, 표정 14라 위로 1px 띄움) */
export default function RatingBadge({ rating }: { rating: Rating }) {
  return (
    <span className={`inline-flex items-start gap-1 text-xs ${COLOR[rating]}`}>
      <span className="mt-px shrink-0">
        <Face rating={rating} />
      </span>
      {RATING_LABEL[rating]}
    </span>
  );
}
