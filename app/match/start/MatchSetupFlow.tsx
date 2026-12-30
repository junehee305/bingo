"use client";
// 매칭 시작하기 3단계 (담당: 준희, 12/28). 원래 온보딩 2~4단계였던 것을 옮겼다 (화면 부품은 app/onboarding 것을 그대로 쓴다)
// 1 다들 봤을 법한 작품 평가 → 2 더 추가할 작품 + 평가 → 3 취향 소개글 → (저장) → 4 휴대폰 인증 → 매칭 켜기 → /match
// 1~3단계는 건너뛸 수 있다. 목록 작품은 모두가 같은 걸 보니까 같이 본 작품이 생겨서 매칭이 잘 된다.
// 4단계 휴대폰 인증은 건너뛸 수 없다 (남길의 채팅 인증 화면 app/chat/PhoneVerify.tsx를 그대로 쓴다). 이미 인증했으면 4단계 없이 바로 켠다.
import { useEffect, useLayoutEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { sendEvent } from "@/lib/events";
import StarterWorks from "@/app/onboarding/StarterWorks";
import StepPreference from "@/app/onboarding/StepPreference";
import WorkPicker, { type PickedWork } from "@/app/onboarding/WorkPicker";
import PhoneVerify from "@/app/chat/PhoneVerify";
import type { StarterGroup } from "@/app/onboarding/starter";
import type { Rating } from "@/lib/types";

const TITLES = [
  "이 중에 본 작품이 있나요?",
  "더 추가하고 싶은 작품이 있나요?",
  "어떤 작품을 좋아하는지 한 줄로 알려 주세요",
  "마지막으로 휴대폰 인증을 해 주세요",
];
const PHONE_STEP = 4;

type Props = {
  userId: string;
  starterGroups: StarterGroup[];
  /** 이미 평가한 목록 작품 (미리 선택) */
  initialStarterRatings: Record<string, Rating>;
  /** 이미 써 둔 취향 소개 */
  initialPreference: string;
  /** 이미 휴대폰 인증을 했는지 (했으면 4단계 없음) */
  phoneVerified: boolean;
};

export default function MatchSetupFlow({
  userId,
  starterGroups,
  initialStarterRatings,
  initialPreference,
  phoneVerified,
}: Props) {
  // 이미 인증한 사람은 3단계가 마지막. 처음 값으로 고정한다
  // (인증하면 서버가 화면을 새로 그려 phoneVerified가 true로 바뀌는데, 그때 4/3처럼 보이지 않게)
  const [LAST_STEP] = useState(phoneVerified ? PHONE_STEP - 1 : PHONE_STEP);
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [starterRatings, setStarterRatings] = useState<Record<string, Rating>>(
    initialStarterRatings,
  );
  const [picked, setPicked] = useState<PickedWork[]>([]);
  const [preference, setPreference] = useState(initialPreference);
  const [busy, setBusy] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  // 다른 화면으로 갔다 돌아와도 "저장 중"으로 멈춰 있지 않게 (Next.js가 화면 상태를 보관하기 때문)
  useLayoutEffect(() => () => setBusy(false), []);

  // 1단계 목록이 길어서, 단계가 바뀌면 맨 위부터 보이게
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [step]);

  async function finish(preferenceToSave: string) {
    setBusy(true);
    setSaveError(null);
    const supabase = createClient();

    // 1) 본 작품 저장 (이미 등록한 작품이면 평가만 바꾼다). 같은 작품이면 2단계 평가가 있을 때만 그걸로 덮는다
    const works = new Map<string, Rating | null>(
      Object.entries(starterRatings),
    );
    for (const { work, rating } of picked)
      if (rating !== null || !works.has(work.id)) works.set(work.id, rating);
    if (works.size > 0) {
      const { error } = await supabase.from("user_works").upsert(
        [...works].map(([work_id, rating]) => ({
          user_id: userId,
          work_id,
          rating,
        })),
        { onConflict: "user_id,work_id" },
      );
      if (error) {
        console.error(error);
        setSaveError("작품을 저장하지 못했어요. 다시 시도해 주세요");
        setBusy(false);
        return;
      }
    }

    // 2) 취향 소개 저장. 인증을 이미 했으면 매칭도 같이 켠다 (매칭 켜기는 마지막에 해야 중간에 실패해도 다시 들어올 수 있다)
    const { error } = await supabase
      .from("profiles")
      .update({
        preference: preferenceToSave.trim() || null,
        ...(phoneVerified ? { match_active: true } : {}),
      })
      .eq("id", userId);
    if (error) {
      console.error(error);
      setSaveError("저장하지 못했어요. 다시 시도해 주세요");
      setBusy(false);
      return;
    }

    if (phoneVerified) {
      void sendEvent("match_started", {});
      router.replace("/match");
      router.refresh();
    } else {
      setBusy(false);
      setStep(PHONE_STEP);
    }
  }

  /** 4단계: 인증이 끝나면 매칭 켜기 */
  async function activate() {
    setBusy(true);
    setSaveError(null);
    const { error } = await createClient()
      .from("profiles")
      .update({ match_active: true })
      .eq("id", userId);
    if (error) {
      console.error(error);
      setSaveError("인증은 됐는데 매칭을 켜지 못했어요. 다시 시도해 주세요");
      setBusy(false);
      return;
    }
    void sendEvent("match_started", {});
    router.replace("/match");
    router.refresh();
  }

  function next() {
    if (step < PHONE_STEP - 1) setStep(step + 1);
    else if (step === PHONE_STEP - 1) void finish(preference);
    else void activate(); // 4단계에서 매칭 켜기만 실패했을 때 다시 시도
  }

  const skipping =
    (step === 1 && Object.keys(starterRatings).length === 0) ||
    (step === 2 && picked.length === 0) ||
    (step === 3 && preference.trim() === "");
  const nextLabel =
    step === LAST_STEP
      ? skipping
        ? "건너뛰고 매칭 시작하기"
        : "매칭 시작하기"
      : skipping
        ? "건너뛰기"
        : "다음";

  return (
    <div className="flex flex-1 flex-col">
      {/* 진행 표시 */}
      <div className="mb-8">
        <p className="mb-2 text-xs font-semibold text-zinc-500">
          매칭 준비 {step}/{LAST_STEP}
        </p>
        <div
          className="flex gap-1.5"
          role="progressbar"
          aria-valuemin={1}
          aria-valuemax={LAST_STEP}
          aria-valuenow={step}
        >
          {TITLES.slice(0, LAST_STEP).map((title, i) => (
            <div
              key={title}
              className={`h-1.5 flex-1 rounded-full transition-colors ${i < step ? "bg-foreground" : "bg-zinc-200 dark:bg-zinc-800"}`}
            />
          ))}
        </div>
      </div>

      <h1 className="mb-2 text-2xl font-semibold leading-snug tracking-tight break-keep">
        {TITLES[step - 1]}
      </h1>

      <div className="flex-1">
        {step === 1 && (
          <StarterWorks
            groups={starterGroups}
            ratings={starterRatings}
            onChange={setStarterRatings}
          />
        )}
        {step === 2 && (
          <>
            <p className="mb-4 text-sm text-zinc-600 dark:text-zinc-400">
              나중에 프로필에서 추가할 수 있어요.
            </p>
            <WorkPicker picked={picked} onChange={setPicked} />
          </>
        )}
        {step === 3 && (
          <>
            <p className="mb-4 text-sm text-zinc-600 dark:text-zinc-400">
              잘 맞는 대화 상대를 찾는 데 쓰여요! 나중에 수정할 수 있어요.
            </p>
            <StepPreference value={preference} onChange={setPreference} />
          </>
        )}
        {step === PHONE_STEP && (
          <PhoneVerify
            key={userId}
            embedded
            onVerified={() => void activate()}
          />
        )}
      </div>

      {saveError && <p className="mt-4 text-sm text-red-600">{saveError}</p>}

      {/* 4단계는 인증 화면 안의 버튼으로 진행한다. 인증 후 매칭 켜기만 실패했을 때 다시 시도 버튼을 보인다 */}
      {(step < PHONE_STEP || saveError) && (
        <div className="sticky bottom-0 mt-6 flex gap-2 bg-background pt-3 pb-2">
          {step > 1 && (
            <button
              type="button"
              onClick={() => setStep(step - 1)}
              disabled={busy}
              className="tap rounded-lg border border-zinc-300 px-5 py-3 text-sm font-semibold disabled:opacity-40 dark:border-zinc-700"
            >
              이전
            </button>
          )}
          <button
            type="button"
            onClick={next}
            disabled={busy}
            className="tap-fill flex-1 rounded-lg bg-foreground py-3 text-sm font-semibold text-background disabled:opacity-40"
          >
            {busy
              ? "저장하는 중…"
              : step === PHONE_STEP
                ? "다시 시도"
                : nextLabel}
          </button>
        </div>
      )}
    </div>
  );
}
