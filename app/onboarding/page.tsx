// 처음 설정 화면 (담당: 하연). 기능 명세: app/onboarding/README.md
// (준희 12/28) 닉네임만 정한다. 글쓰기 · 댓글 · 좋아요 · 매칭 시작하기 등을 처음 누를 때 로그인과 함께 거친다.
//   작품 평가 · 취향 소개는 "매칭 시작하기"를 누를 때 받는다 (app/match/start)
// - 로그인 안 했으면 /login, 이미 마쳤으면(profiles.onboarded) 원래 가려던 화면(?next=, 없으면 홈)으로 보낸다.
// - 로그인 쿠키를 읽으므로 <Suspense> 안에서 확인한다 (cacheComponents 규칙).
import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { loginPath, safeNextPath } from "@/lib/nextPath";
import { createClient } from "@/lib/supabase/server";
import OnboardingFlow from "./OnboardingFlow";
import { generateNickname } from "./nickname";

export const metadata: Metadata = { title: "시작하기 · BINGO" };

export default function OnboardingPage({ searchParams }: PageProps<"/onboarding">) {
  return (
    <main className="flex min-h-screen flex-col px-6 py-8">
      <Suspense fallback={<p className="text-sm text-zinc-500">불러오는 중…</p>}>
        <OnboardingGate searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function OnboardingGate({ searchParams }: { searchParams: PageProps<"/onboarding">["searchParams"] }) {
  const { next: rawNext } = await searchParams;
  const next = safeNextPath(typeof rawNext === "string" ? rawNext : null);
  // 요청 때만 실행: Supabase 로그인 확인이 안에서 Date.now()를 쓰고, 닉네임은 Math.random()으로 만든다
  await connection();
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect(loginPath(next)); // 로그인하면 다시 온보딩(아직 안 했으면) → next

  const { data: profile } = await supabase
    .from("profiles")
    .select("onboarded")
    .eq("id", user.id)
    .single();
  if (profile?.onboarded) redirect(next ?? "/");

  // 닉네임은 서버에서 한 번 만들어 넘긴다 (브라우저와 서버가 서로 다른 값을 만들지 않게)
  return <OnboardingFlow userId={user.id} initialNickname={generateNickname()} next={next} />;
}
