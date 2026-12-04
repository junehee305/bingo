"use client";
// 3단계: 취향 소개글 (선택, 담당: 하연) → profiles.preference

export const PREFERENCE_MAX = 100;

type Props = {
  value: string;
  onChange: (value: string) => void;
};

export default function StepPreference({ value, onChange }: Props) {
  return (
    <div className="flex flex-col gap-2">
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        maxLength={PREFERENCE_MAX}
        placeholder="예: 여운이 긴 결말과 담담한 성장 이야기를 좋아해요"
        aria-label="취향 소개글"
        className="w-full rounded-lg border border-zinc-300 bg-transparent px-4 py-3 text-[15px] outline-none focus:border-foreground dark:border-zinc-700"
      />
      <p className="text-xs text-zinc-500">
        {value.length}/{PREFERENCE_MAX} · 비워 두어도 괜찮아요
      </p>
    </div>
  );
}
