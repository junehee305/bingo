"use client";
// 처음 설정 3단계 (담당: 하연): 1 닉네임 → 2 최근 본 작품 + 평가 → 3 취향 소개글
// 입력값은 모두 여기서 들고 있다가 "시작하기"를 누르면 한 번에 저장한다.
import { useLayoutEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import StepNickname from "./StepNickname";
import StepPreference from "./StepPreference";
import WorkPicker, { type PickedWork } from "./WorkPicker";
import { nicknameProblem } from "./nickname";

const TITLES = [
  "여기서 사용할 이름을 정해 주세요",
  "최근에 감상한 작품이 있나요?",
  "어떤 작품을 좋아하는지 한 줄로 알려 주세요",
];
const LAST_STEP = TITLES.length;
const DUPLICATE_NICKNAME = "이미 사용 중인 닉네임이에요";

type Props = {
  userId: string;
  initialNickname: string;
};

export default function OnboardingFlow({ userId, initialNickname }: Props) {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [nickname, setNickname] = useState(initialNickname);
  const [nicknameError, setNicknameError] = useState<string | null>(null);
  const [picked, setPicked] = useState<PickedWork[]>([]);
  const [preference, setPreference] = useState("");
  const [busy, setBusy] = useState(false); // 닉네임 확인 · 저장 중
  const [saveError, setSaveError] = useState<string | null>(null);

  // 다른 화면으로 갔다 돌아와도 "저장 중"으로 멈춰 있지 않게 (Next.js가 화면 상태를 보관하기 때문)
  useLayoutEffect(() => () => setBusy(false), []);

  async function goFromNickname() {
    const problem = nicknameProblem(nickname);
    if (problem) {
      setNicknameError(problem);
      return;
    }
    setBusy(true);
    setNicknameError(null);
    const { count, error } = await createClient()
      .from("profiles")
      .select("id", { count: "exact", head: true })
      .eq("nickname", nickname.trim())
      .neq("id", userId);
    setBusy(false);
    if (error) {
      setNicknameError("이름을 확인하지 못했어요. 다시 시도해 주세요");
      return;
    }
    if (count && count > 0) {
      setNicknameError(DUPLICATE_NICKNAME);
      return;
    }
    setStep(2);
  }

  async function finish(preferenceToSave: string) {
    setBusy(true);
    setSaveError(null);
    const supabase = createClient();

    // 1) 본 작품 저장 (이미 등록한 작품이면 평가만 바꾼다)
    if (picked.length > 0) {
      const { error } = await supabase.from("user_works").upsert(
        picked.map(({ work, rating }) => ({ user_id: userId, work_id: work.id, rating })),
        { onConflict: "user_id,work_id" },
      );
      if (error) {
        console.error(error);
        setSaveError("작품을 저장하지 못했어요. 다시 시도해 주세요");
        setBusy(false);
        return;
      }
    }

    // 2) 프로필 저장 + 완료 표시 (마지막에 해야 중간에 실패해도 다시 들어올 수 있다)
    const { error } = await supabase
      .from("profiles")
      .update({
        nickname: nickname.trim(),
        preference: preferenceToSave.trim() || null,
        onboarded: true,
      })
      .eq("id", userId);

    if (error) {
      console.error(error);
      setBusy(false);
      if (error.code === "23505") {
        // 그 사이 다른 사람이 같은 닉네임을 가져갔을 때
        setNicknameError(DUPLICATE_NICKNAME);
        setStep(1);
      } else {
        setSaveError("저장하지 못했어요. 다시 시도해 주세요");
      }
      return;
    }

    router.replace("/");
    router.refresh();
  }

  // 고른 작품은 모두 평가해야 다음으로 (평가 없는 감상 작품은 만들지 않는다)
  const unratedCount = picked.filter((p) => p.rating === null).length;
  const blocked = step === 2 && unratedCount > 0;

  function next() {
    if (blocked) return;
    if (step === 1) void goFromNickname();
    else if (step < LAST_STEP) setStep(step + 1);
    else void finish(preference);
  }

  const nextLabel =
    step === LAST_STEP ? "시작하기" : step === 2 && picked.length === 0 ? "건너뛰기" : "다음";

  return (
    <div className="flex flex-1 flex-col">
      {/* 진행 표시 */}
      <div className="mb-8">
        <p className="mb-2 text-xs font-medium text-zinc-500">
          {step}/{LAST_STEP}
        </p>
        <div className="h-1 rounded-full bg-zinc-200 dark:bg-zinc-800">
          <div
            className="h-full rounded-full bg-foreground transition-all"
            style={{ width: `${(step / LAST_STEP) * 100}%` }}
          />
        </div>
      </div>

      <h1 className="mb-6 text-xl font-bold leading-snug break-keep">{TITLES[step - 1]}</h1>

      <div className="flex-1">
        {step === 1 && (
          <StepNickname
            value={nickname}
            onChange={(v) => {
              setNickname(v);
              setNicknameError(null);
            }}
            error={nicknameError}
          />
        )}
        {step === 2 && <WorkPicker picked={picked} onChange={setPicked} />}
        {step === 3 && <StepPreference value={preference} onChange={setPreference} />}
      </div>

      {blocked && (
        <p className="mt-4 text-sm text-amber-700 dark:text-amber-400">
          평가하지 않은 작품이 {unratedCount}개 있어요. 평가를 고르거나 빼 주세요
        </p>
      )}
      {saveError && <p className="mt-4 text-sm text-red-600">{saveError}</p>}

      {/* 아래 버튼 */}
      <div className="sticky bottom-0 mt-6 flex gap-2 bg-background pt-3 pb-2">
        {step > 1 && (
          <button
            type="button"
            onClick={() => setStep(step - 1)}
            disabled={busy}
            className="rounded-lg border border-zinc-300 px-5 py-3 text-sm font-semibold disabled:opacity-50 dark:border-zinc-700"
          >
            이전
          </button>
        )}
        <button
          type="button"
          onClick={next}
          disabled={busy || blocked}
          className="flex-1 rounded-lg bg-foreground py-3 text-sm font-semibold text-background disabled:opacity-50"
        >
          {busy ? (step === LAST_STEP ? "저장하는 중…" : "확인하는 중…") : nextLabel}
        </button>
      </div>
      {step === LAST_STEP && preference.trim() !== "" && (
        <button
          type="button"
          onClick={() => {
            setPreference("");
            void finish("");
          }}
          disabled={busy}
          className="mt-1 text-center text-xs text-zinc-500 underline disabled:opacity-50"
        >
          건너뛰고 시작하기
        </button>
      )}
    </div>
  );
}
