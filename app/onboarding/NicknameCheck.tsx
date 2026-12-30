"use client";
// 닉네임 실시간 중복 확인 (담당: 하연). 온보딩 1단계와 프로필 관리에서 같이 쓴다.
// 입력을 멈추면 0.4초 뒤에 "나 말고 같은 닉네임이 있는지" 확인한다.
// (저장 · 다음 버튼을 누를 때도 각 화면에서 한 번 더 확인한다)
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { nicknameProblem } from "./nickname";

/** "checking" 확인 중 / true 이미 사용 중 / false 사용 가능 / null 확인 안 함(글자 수가 안 맞음 · 확인 실패) */
export type NicknameStatus = "checking" | boolean | null;

type Check = { name: string; taken: boolean | null }; // taken null = 확인 실패

export function useNicknameCheck(value: string, userId: string): NicknameStatus {
  const trimmed = value.trim();
  const problem = nicknameProblem(value);
  const [check, setCheck] = useState<Check | null>(null);

  useEffect(() => {
    if (problem) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      const { count, error } = await createClient()
        .from("profiles")
        .select("id", { count: "exact", head: true })
        .eq("nickname", trimmed)
        .neq("id", userId);
      if (!cancelled) setCheck({ name: trimmed, taken: error ? null : (count ?? 0) > 0 });
    }, 400);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [trimmed, problem, userId]);

  if (problem) return null;
  return check?.name === trimmed ? check.taken : "checking";
}

/** 확인 결과 한 줄. error(저장 · 다음 때 생긴 오류)가 있으면 그걸 먼저 보여 준다 */
export function NicknameStatusText({
  status,
  error,
  id,
  className = "min-h-5 text-sm",
}: {
  status: NicknameStatus;
  error?: string | null;
  id?: string;
  className?: string;
}) {
  return (
    <p id={id} role="status" className={className}>
      {error ? (
        <span className="text-red-600">{error}</span>
      ) : status === "checking" ? (
        <span className="text-zinc-500">확인하는 중…</span>
      ) : status === true ? (
        <span className="text-red-600">이미 사용 중인 닉네임이에요</span>
      ) : status === false ? (
        <span className="text-emerald-700 dark:text-emerald-400">✓ 사용할 수 있는 닉네임이에요</span>
      ) : null}
    </p>
  );
}
