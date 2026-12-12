"use client";
// 처음 설정 4단계 (담당: 하연): 1 닉네임 → 2 다들 봤을 법한 작품 평가 (준희 12/12) → 3 더 추가할 작품 + 평가 → 4 취향 소개글
// 입력값은 모두 여기서 들고 있다가 "시작하기"를 누르면 한 번에 저장한다.
// 저장이 끝나면 완료 화면(Done.tsx)을 보여 주고 환영 메일을 보낸다 (준희 12/12).
import { useEffect, useLayoutEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import StepNickname from "./StepNickname";
import StepPreference from "./StepPreference";
import WorkPicker, { type PickedWork } from "./WorkPicker";
import StarterWorks from "./StarterWorks";
import Done from "./Done";
import { nicknameProblem } from "./nickname";
import type { StarterGroup } from "./starter";
import type { Rating } from "@/lib/types";

const TITLES = [
  "여기서 사용할 이름을 정해 주세요",
  "이 중에 본 작품이 있나요?",
  "더 추가하고 싶은 작품이 있나요?",
  "어떤 작품을 좋아하는지 한 줄로 알려 주세요",
];
const LAST_STEP = TITLES.length;
const DUPLICATE_NICKNAME = "이미 사용 중인 닉네임이에요";

type Props = {
  userId: string;
  initialNickname: string;
  starterGroups: StarterGroup[];
};

export default function OnboardingFlow({ userId, initialNickname, starterGroups }: Props) {
  const [step, setStep] = useState(1);
  const [nickname, setNickname] = useState(initialNickname);
  const [nicknameError, setNicknameError] = useState<string | null>(null);
  const [starterRatings, setStarterRatings] = useState<Record<string, Rating>>({});
  const [picked, setPicked] = useState<PickedWork[]>([]);
  const [preference, setPreference] = useState("");
  const [busy, setBusy] = useState(false); // 닉네임 확인 · 저장 중
  const [saveError, setSaveError] = useState<string | null>(null);
  const [done, setDone] = useState(false); // 저장 끝 → 완료 화면

  // 다른 화면으로 갔다 돌아와도 "저장 중"으로 멈춰 있지 않게 (Next.js가 화면 상태를 보관하기 때문)
  useLayoutEffect(() => () => setBusy(false), []);

  // 2단계 목록이 길어서, 단계가 바뀌면 맨 위부터 보이게
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [step]);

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
    //    2단계 목록 평가 + 3단계에서 고른 작품. 같은 작품이면 3단계 평가가 있을 때만 그걸로 덮는다
    const works = new Map<string, Rating | null>(Object.entries(starterRatings));
    for (const { work, rating } of picked) if (rating !== null || !works.has(work.id)) works.set(work.id, rating);
    if (works.size > 0) {
      const { error } = await supabase.from("user_works").upsert(
        [...works].map(([work_id, rating]) => ({ user_id: userId, work_id, rating })),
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

    setBusy(false);
    setDone(true);
  }

  function next() {
    if (step === 1) void goFromNickname();
    else if (step < LAST_STEP) setStep(step + 1);
    else void finish(preference);
  }

  const skipping =
    (step === 2 && Object.keys(starterRatings).length === 0) || (step === 3 && picked.length === 0);
  const nextLabel = step === LAST_STEP ? "시작하기" : skipping ? "건너뛰기" : "다음";

  if (done) return <Done nickname={nickname.trim()} />;

  return (
    <div className="flex flex-1 flex-col">
      {/* 진행 표시 */}
      <div className="mb-8">
        <p className="mb-2 text-xs font-medium text-zinc-500">
          {step}/{LAST_STEP}
        </p>
        {/* 단계마다 한 칸: 지나온 단계 · 지금 단계는 채운다 */}
        <div className="flex gap-1.5" role="progressbar" aria-valuemin={1} aria-valuemax={LAST_STEP} aria-valuenow={step}>
          {TITLES.map((title, i) => (
            <div
              key={title}
              className={`h-1.5 flex-1 rounded-full transition-colors ${
                i < step ? "bg-foreground" : "bg-zinc-200 dark:bg-zinc-800"
              }`}
            />
          ))}
        </div>
      </div>

      {/* 2 ~ 4단계는 제목 바로 아래 안내 문구가 붙어서 간격을 좁힌다 */}
      <h1 className={`${step === 1 ? "mb-6" : "mb-2"} text-xl font-bold leading-snug break-keep`}>
        {TITLES[step - 1]}
      </h1>

      <div className="flex-1">
        {step === 1 && (
          <StepNickname
            userId={userId}
            value={nickname}
            onChange={(v) => {
              setNickname(v);
              setNicknameError(null);
            }}
            error={nicknameError}
          />
        )}
        {step === 2 && <StarterWorks groups={starterGroups} ratings={starterRatings} onChange={setStarterRatings} />}
        {step === 3 && (
          <>
            <p className="mb-4 text-sm text-zinc-600 dark:text-zinc-400">나중에 추가할 수 있어요.</p>
            <WorkPicker picked={picked} onChange={setPicked} />
          </>
        )}
        {step === 4 && (
          <>
            <p className="mb-4 text-sm text-zinc-600 dark:text-zinc-400">
              잘 맞는 대화 상대를 찾는 데 쓰여요! 나중에 수정할 수 있어요.
            </p>
            <StepPreference value={preference} onChange={setPreference} />
          </>
        )}
      </div>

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
          disabled={busy}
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
