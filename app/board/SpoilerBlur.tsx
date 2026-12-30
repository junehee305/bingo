"use client";
// 스포일러 가리기 (담당: 남길). posts.has_spoiler 글의 본문을 흐리게 가린다.
// 새 글 쓰기 체크박스 안내 문구(SpoilerCheckbox의 SPOILER_HINT "다른 사람에게는 흐리게 가려져요.")와 맞춘 동작이다.
// - SpoilerPreview: 글 카드(components/PostCard)용. "⚠ 스포일러 포함" 표시만 하고 누를 수 없다
//   → 카드를 누르면 원래대로 글 상세로 간다
// - SpoilerReveal: 글 상세(app/board/[postId]/PostBody)용. "⚠ 스포일러 확인하기" 버튼을 누르면 본문이 보인다
//   (하연 추가) size="sm": 댓글(CommentItem)용 작은 모양
//   한 번 보면 그 화면에서는 계속 보인다
// 가려진 동안 본문은 흐리게만 보이고, 눌리거나(inert) 읽히지(aria-hidden) 않는다
import { useState, type ReactNode } from "react";

/** 세모 느낌표 (주의) 아이콘. 글자 크기에 맞춰 1em */
function WarningIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-[1.1em] w-[1.1em] shrink-0"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M10.3 3.9 2.4 17.6A2 2 0 0 0 4.1 20.6h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z" />
      <path d="M12 9.5v4.5" />
      <path d="M12 17.3h.01" />
    </svg>
  );
}

/** 흐린 본문. 긴 글도 너무 길게 차지하지 않게 높이를 제한 */
function Blurred({ children }: { children: ReactNode }) {
  return (
    <div aria-hidden inert className="pointer-events-none max-h-32 overflow-hidden blur-[6px] select-none">
      {children}
    </div>
  );
}

/** 글 카드용: 흐린 본문 + 가운데 "⚠ 스포일러 포함" (누를 수 없음, 카드 링크가 그대로 동작) */
export function SpoilerPreview({ children }: { children: ReactNode }) {
  return (
    <div className="relative min-h-12">
      <Blurred>{children}</Blurred>
      <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
        <span className="flex items-center gap-1.5 rounded-full border whitespace-nowrap border-zinc-300 bg-background/90 px-3 py-1 text-xs font-semibold text-zinc-600 dark:border-zinc-700 dark:text-zinc-300">
          <WarningIcon />
          스포일러 포함
        </span>
      </div>
    </div>
  );
}

/** 글 상세용: 흐린 본문 + 가운데 "⚠ 스포일러 확인하기" 버튼 → 누르면 본문 보이기 */
export function SpoilerReveal({
  children,
  size = "md",
  onReveal,
}: {
  children: ReactNode;
  size?: "md" | "sm";
  /** 버튼을 눌러 본문을 열었을 때 한 번 */
  onReveal?: () => void;
}) {
  const [shown, setShown] = useState(false);
  if (shown) return <>{children}</>;

  const small = size === "sm";
  return (
    <div className={`relative ${small ? "min-h-10" : "min-h-16"}`}>
      <Blurred>{children}</Blurred>
      <div className="absolute inset-0 flex items-center justify-center">
        <button
          type="button"
          onClick={() => {
            setShown(true);
            onReveal?.();
          }}
          className={`tap flex items-center gap-1.5 rounded-full border whitespace-nowrap border-zinc-300 bg-zinc-100 ${small ? "px-3 py-1 text-xs" : "px-4 py-2 text-sm"} font-semibold text-zinc-700 shadow-sm dark:border-zinc-600 dark:bg-zinc-800 dark:text-zinc-200`}
        >
          <WarningIcon />
          스포일러 확인하기
        </button>
      </div>
    </div>
  );
}
