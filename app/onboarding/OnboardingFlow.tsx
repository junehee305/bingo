"use client";
// 처음 설정 (담당: 하연): 닉네임 정하기
// (준희 12/28) 4단계 → 1단계. 작품 평가 · 더 추가할 작품 · 취향 소개는 "매칭 시작하기"를 누를 때 받는다 (app/match/start/MatchSetupFlow.tsx)
//   글쓰기 · 댓글 · 좋아요 등을 하려다 로그인한 사람이 바로 하던 걸 이어서 할 수 있게, 여기서는 이름만 정한다.
// 저장이 끝나면 완료 화면(Done.tsx)을 보여 주고 환영 메일을 보낸다 (준희 12/12). 완료 화면에서 원래 가려던 화면(next)으로 간다.
import { useLayoutEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { sendEvent } from "@/lib/events";
import StepNickname from "./StepNickname";
import Done from "./Done";
import { nicknameProblem } from "./nickname";

const DUPLICATE_NICKNAME = "이미 사용 중인 닉네임이에요";

type Props = {
  userId: string;
  initialNickname: string;
  /** 온보딩이 끝나면 갈 화면 (없으면 홈) */
  next: string | null;
};

export default function OnboardingFlow({ userId, initialNickname, next }: Props) {
  const [nickname, setNickname] = useState(initialNickname);
  const [nicknameError, setNicknameError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false); // 닉네임 확인 · 저장 중
  const [saveError, setSaveError] = useState<string | null>(null);
  const [done, setDone] = useState(false); // 저장 끝 → 완료 화면

  // 다른 화면으로 갔다 돌아와도 "저장 중"으로 멈춰 있지 않게 (Next.js가 화면 상태를 보관하기 때문)
  useLayoutEffect(() => () => setBusy(false), []);

  async function finish() {
    const problem = nicknameProblem(nickname);
    if (problem) {
      setNicknameError(problem);
      return;
    }
    setBusy(true);
    setNicknameError(null);
    setSaveError(null);
    const supabase = createClient();

    const { count, error: checkError } = await supabase
      .from("profiles")
      .select("id", { count: "exact", head: true })
      .eq("nickname", nickname.trim())
      .neq("id", userId);
    if (checkError) {
      setBusy(false);
      setNicknameError("이름을 확인하지 못했어요. 다시 시도해 주세요");
      return;
    }
    if (count && count > 0) {
      setBusy(false);
      setNicknameError(DUPLICATE_NICKNAME);
      return;
    }

    const { error } = await supabase
      .from("profiles")
      .update({ nickname: nickname.trim(), onboarded: true })
      .eq("id", userId);
    setBusy(false);
    if (error) {
      console.error(error);
      // 23505: 그 사이 다른 사람이 같은 닉네임을 가져갔을 때
      if (error.code === "23505") setNicknameError(DUPLICATE_NICKNAME);
      else setSaveError("저장하지 못했어요. 다시 시도해 주세요");
      return;
    }
    void sendEvent("onboarding_completed", {}); // (준희 12/28) 가입 완료 로그
    setDone(true);
  }

  if (done) return <Done nickname={nickname.trim()} next={next} />;

  return (
    <div className="flex flex-1 flex-col">
      <h1 className="mb-2 text-2xl font-semibold leading-snug tracking-tight break-keep">여기서 사용할 이름을 정해 주세요</h1>
      <p className="mb-6 text-sm text-zinc-600 dark:text-zinc-400">마음에 들면 그대로 써도 돼요. 나중에 바꿀 수 있어요.</p>

      <div className="flex-1">
        <StepNickname
          userId={userId}
          value={nickname}
          onChange={(v) => {
            setNickname(v);
            setNicknameError(null);
          }}
          error={nicknameError}
        />
      </div>

      {saveError && <p className="mt-4 text-sm text-red-600">{saveError}</p>}

      <div className="sticky bottom-0 mt-6 bg-background pt-3 pb-2">
        <button
          type="button"
          onClick={() => void finish()}
          disabled={busy}
          className="tap-fill h-12 w-full rounded-lg bg-foreground text-sm font-semibold text-background disabled:opacity-40"
        >
          {busy ? "저장하는 중…" : "시작하기"}
        </button>
      </div>
    </div>
  );
}
