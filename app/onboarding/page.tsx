// 처음 설정 화면 (담당: 하연). 기능 명세: app/onboarding/README.md
// - 로그인 안 했으면 /login, 이미 마쳤으면(profiles.onboarded) 홈으로 보낸다.
// - 로그인 쿠키를 읽으므로 <Suspense> 안에서 확인한다 (cacheComponents 규칙).
import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import OnboardingFlow from "./OnboardingFlow";
import { generateNickname } from "./nickname";
import { loadStarterGroups } from "./starter";

export const metadata: Metadata = { title: "시작하기 · BINGO" };

export default function OnboardingPage() {
  return (
    <main className="flex min-h-screen flex-col px-6 py-8">
      <Suspense fallback={<p className="text-sm text-zinc-500">불러오는 중…</p>}>
        <OnboardingGate />
      </Suspense>
    </main>
  );
}

async function OnboardingGate() {
  // 요청 때만 실행: Supabase 로그인 확인이 안에서 Date.now()를 쓰고, 닉네임은 Math.random()으로 만든다
  await connection();
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("onboarded")
    .eq("id", user.id)
    .single();
  if (profile?.onboarded) redirect("/");

  // 닉네임은 서버에서 한 번 만들어 넘긴다 (브라우저와 서버가 서로 다른 값을 만들지 않게)
  // 2단계 "다들 봤을 법한 작품" 목록도 여기서 준비한다 (app/onboarding/starter.ts)
  const starterGroups = await loadStarterGroups(supabase);
  return <OnboardingFlow userId={user.id} initialNickname={generateNickname()} starterGroups={starterGroups} />;
}
