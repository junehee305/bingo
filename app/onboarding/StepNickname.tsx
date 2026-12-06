"use client";
// 1단계: 닉네임 정하기 (담당: 하연)
// 입력을 멈추면 바로 중복 확인해서 "사용할 수 있어요 / 이미 사용 중이에요"를 보여 준다 (NicknameCheck)
// ("다음"을 누를 때도 한 번 더 확인한다: OnboardingFlow의 goFromNickname)
import { generateNickname, NICKNAME_MAX, NICKNAME_MIN } from "./nickname";
import { NicknameStatusText, useNicknameCheck } from "./NicknameCheck";

type Props = {
  userId: string;
  value: string;
  onChange: (value: string) => void;
  error: string | null;
};

export default function StepNickname({ userId, value, onChange, error }: Props) {
  const length = value.trim().length;
  const status = useNicknameCheck(value, userId);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex gap-2">
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          maxLength={NICKNAME_MAX + 5}
          aria-label="이름"
          aria-describedby="nickname-status"
          className={`min-w-0 flex-1 rounded-lg border bg-transparent px-4 py-3 text-[15px] outline-none focus:border-foreground ${
            status === true || error ? "border-red-500" : "border-zinc-300 dark:border-zinc-700"
          }`}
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
      <NicknameStatusText id="nickname-status" status={status} error={error} />
    </div>
  );
}
