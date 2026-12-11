"use client";
// "스포일러 포함" 체크박스 (담당: 남길). 새 글 쓰기 · 글 수정에서 "감상" 제목 줄 오른쪽에 같은 모양으로 쓴다.
// 체크한 값은 등록 · 저장할 때 posts.has_spoiler로 저장된다.

export const SPOILER_HINT = "다른 사람에게는 흐리게 가려져요.";

type Props = {
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
};

export default function SpoilerCheckbox({ checked, onChange, disabled }: Props) {
  return (
    // disabled면 흐리게 (작품을 고르기 전처럼 아직 못 쓰는 상태)
    <label
      className={`flex items-center gap-1.5 text-sm text-zinc-600 transition-opacity dark:text-zinc-300 ${
        disabled ? "cursor-not-allowed opacity-40" : "cursor-pointer"
      }`}
    >
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        disabled={disabled}
        className={`h-4 w-4 accent-rose-500 ${disabled ? "cursor-not-allowed" : "cursor-pointer"}`}
      />
      스포일러 포함
    </label>
  );
}
