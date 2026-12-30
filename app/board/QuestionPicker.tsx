"use client";
// 글쓰기 질문 고르기 (담당: 남길). 새 글 쓰기 · 글 수정의 입력칸 위에 보인다. 질문 목록: questions.ts
// - 고르기 전: 안내 문구 + 질문 목록
//   폭 360px 폰에서도 2줄에 들어가게 글씨 크기 · 간격을 맞췄다 (목록 순서도 긴 질문과 짧은 질문이 한 줄에 오게)
// - 고른 뒤: 고른 질문을 크게 + ✕(떼기), 나머지 질문은 그 아래 더 작게 (누르면 그 질문으로 바뀜)
type Props = {
  questions: string[];
  value: string | null;
  onChange: (question: string | null) => void;
  disabled?: boolean;
};

export default function QuestionPicker({ questions, value, onChange, disabled = false }: Props) {
  const others = questions.filter((q) => q !== value);
  return (
    <div className="mt-2">
      {value ? (
        <div className="flex items-center gap-2 rounded-lg bg-zinc-100 py-1 pr-1 pl-3 dark:bg-zinc-900">
          <p className="min-w-0 flex-1 py-1.5 text-sm font-medium break-keep">{value}</p>
          <button
            type="button"
            onClick={() => onChange(null)}
            disabled={disabled}
            aria-label="질문 떼기"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm text-zinc-500"
          >
            ✕
          </button>
        </div>
      ) : (
        others.length > 0 && <p className="text-xs text-zinc-500">질문을 골라 답해 볼 수도 있어요.</p>
      )}
      {others.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1" role="group" aria-label={value ? "다른 질문으로 바꾸기" : "질문 고르기 (선택)"}>
          {others.map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => onChange(q)}
              disabled={disabled}
              className={`rounded-full border px-2 text-[11px] tracking-tight whitespace-nowrap ${
                value
                  ? "border-zinc-200 py-1 text-zinc-500 dark:border-zinc-800"
                  : "border-zinc-300 py-1.5 text-zinc-600 dark:border-zinc-700 dark:text-zinc-300"
              }`}
            >
              {q}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
