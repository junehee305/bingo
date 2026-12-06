"use client";
// 프로필 수정 폼 (담당: 하연): 사진 · 닉네임 · 취향 한 줄 → profiles 저장
import { useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import type { Profile, Work } from "@/lib/types";
import { NICKNAME_MAX, NICKNAME_MIN, nicknameProblem } from "@/app/onboarding/nickname";
import { NicknameStatusText, useNicknameCheck } from "@/app/onboarding/NicknameCheck";
import { CoverPickerSheet } from "../AvatarPicker";
import ProfilePhoto from "../ProfilePhoto";

const PREFERENCE_MAX = 100; // 온보딩 3단계와 같은 길이
const DUPLICATE_NICKNAME = "이미 사용 중인 닉네임이에요";

const inputClass =
  "w-full rounded-lg border border-zinc-300 bg-transparent px-4 py-3 text-[15px] outline-none focus:border-foreground dark:border-zinc-700";

type Props = { profile: Profile; works: Work[] };

export default function EditProfileForm({ profile, works }: Props) {
  const router = useRouter();
  const [avatarUrl, setAvatarUrl] = useState(profile.avatar_url);
  const [nickname, setNickname] = useState(profile.nickname ?? "");
  const [preference, setPreference] = useState(profile.preference ?? "");
  const [pickerOpen, setPickerOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [nicknameError, setNicknameError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  // 입력하는 동안 실시간 중복 확인 (원래 닉네임 그대로면 안내를 띄우지 않음)
  const checked = useNicknameCheck(nickname, profile.id);
  const nicknameStatus = nickname.trim() === (profile.nickname ?? "").trim() ? null : checked;

  // 다른 화면에 갔다 돌아오면 저장 안 한 입력 · "저장 중" · 열린 창은 원래대로 (Next.js가 화면 상태를 보관하기 때문)
  // 되돌릴 값은 가장 최근에 받은 프로필(저장했다면 새로 저장한 값)
  const savedRef = useRef(profile);
  useLayoutEffect(() => {
    savedRef.current = profile;
  }, [profile]);
  useLayoutEffect(
    () => () => {
      const saved = savedRef.current;
      setNickname(saved.nickname ?? "");
      setPreference(saved.preference ?? "");
      setAvatarUrl(saved.avatar_url);
      setNicknameError(null);
      setSaveError(null);
      setSaving(false);
      setPickerOpen(false);
    },
    [],
  );

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const trimmed = nickname.trim();
    const problem = nicknameProblem(trimmed);
    if (problem) {
      setNicknameError(problem);
      return;
    }

    setSaving(true);
    setNicknameError(null);
    setSaveError(null);
    const supabase = createClient();

    // 닉네임 중복 확인 (나 말고 같은 닉네임이 있는지)
    const { count, error: checkError } = await supabase
      .from("profiles")
      .select("id", { count: "exact", head: true })
      .eq("nickname", trimmed)
      .neq("id", profile.id);
    if (checkError) {
      setSaving(false);
      setSaveError("저장하지 못했어요. 다시 시도해 주세요");
      return;
    }
    if (count && count > 0) {
      setSaving(false);
      setNicknameError(DUPLICATE_NICKNAME);
      return;
    }

    const { error } = await supabase
      .from("profiles")
      .update({ nickname: trimmed, preference: preference.trim() || null, avatar_url: avatarUrl })
      .eq("id", profile.id);

    if (error) {
      console.error(error);
      setSaving(false);
      if (error.code === "23505") setNicknameError(DUPLICATE_NICKNAME);
      else setSaveError("저장하지 못했어요. 다시 시도해 주세요");
      return;
    }

    // 프로필 관리 화면을 방문 기록에서 빼고 내 프로필로 (뒤로 가기로 수정 화면에 다시 오지 않게)
    router.replace("/profile");
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-5 px-4 py-6">
      {/* 사진 */}
      <div className="flex flex-col items-center gap-2">
        <button type="button" onClick={() => setPickerOpen(true)} className="relative rounded-full" aria-label="프로필 사진 바꾸기">
          <ProfilePhoto src={avatarUrl} size={88} label={nickname || undefined} />
          <span className="absolute right-0 bottom-0 flex h-7 w-7 items-center justify-center rounded-full border-2 border-background bg-foreground text-[13px] text-background">
            <span className="inline-block -scale-x-100">✎</span>
          </span>
        </button>
      </div>
      <CoverPickerSheet
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        works={works}
        selected={avatarUrl}
        onPick={(url) => {
          setAvatarUrl(url);
          setPickerOpen(false);
        }}
      />

      {/* 닉네임 */}
      <div>
        <label htmlFor="nickname" className="mb-1 block text-sm font-medium">
          닉네임
        </label>
        <input
          id="nickname"
          type="text"
          value={nickname}
          onChange={(e) => {
            setNickname(e.target.value);
            setNicknameError(null);
          }}
          maxLength={NICKNAME_MAX + 5}
          aria-describedby="nickname-status"
          className={`${inputClass} ${nicknameStatus === true || nicknameError ? "border-red-500!" : ""}`}
        />
        <p className="mt-1 text-xs text-zinc-500">
          {NICKNAME_MIN}~{NICKNAME_MAX}자 · 현재 {nickname.trim().length}자
        </p>
        <div className="mt-1">
          <NicknameStatusText id="nickname-status" status={nicknameStatus} error={nicknameError} />
        </div>
      </div>

      {/* 취향 소개 */}
      <div>
        <label htmlFor="preference" className="mb-1 block text-sm font-medium">
          취향 소개
        </label>
        <input
          id="preference"
          type="text"
          value={preference}
          onChange={(e) => setPreference(e.target.value)}
          maxLength={PREFERENCE_MAX}
          placeholder="예: 여운이 긴 결말과 담담한 성장 이야기를 좋아해요"
          className={inputClass}
        />
        <p className="mt-1 text-xs text-zinc-500">
          {preference.length}/{PREFERENCE_MAX} · 비워 두어도 괜찮아요
        </p>
      </div>

      {saveError && <p className="text-sm text-red-600">{saveError}</p>}

      <button
        type="submit"
        disabled={saving}
        className="rounded-lg bg-foreground py-3 text-sm font-semibold text-background disabled:opacity-50"
      >
        {saving ? "저장하는 중…" : "저장"}
      </button>
    </form>
  );
}
