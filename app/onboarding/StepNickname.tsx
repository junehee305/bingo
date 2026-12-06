"use client";
// 1단계: 닉네임 정하기 (담당: 하연)
import { generateNickname, NICKNAME_MAX, NICKNAME_MIN } from "./nickname";

type Props = {
  value: string;
  onChange: (value: string) => void;
  error: string | null;
};

export default function StepNickname({ value, onChange, error }: Props) {
  const length = value.trim().length;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex gap-2">
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          maxLength={NICKNAME_MAX + 5}
          aria-label="이름"
          className="min-w-0 flex-1 rounded-lg border border-zinc-300 bg-transparent px-4 py-3 text-[15px] outline-none focus:border-foreground dark:border-zinc-700"
        />
        <button
          type="button"
          onClick={() => onChange(generateNickname())}
          className="shrink-0 rounded-lg border border-zinc-300 px-3 text-sm text-zinc-600 dark:border-zinc-700 dark:text-zinc-300"
        >
          다시 만들기
        </button>
      </div>
      <p className={`text-xs ${length > NICKNAME_MAX ? "text-red-600" : "text-zinc-500"}`}>
        {NICKNAME_MIN}~{NICKNAME_MAX}자 · 현재 {length}자 · 나중에 프로필에서 바꿀 수 있어요
      </p>
      {error && <p className="text-sm text-red-600">{error}</p>}
    </div>
  );
}
