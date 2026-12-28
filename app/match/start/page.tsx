// 매칭 시작하기 (담당: 준희, 12/28). /match의 "매칭 시작하기" → (로그인 · 닉네임) → 여기
// 본 작품 고르기(다들 봤을 법한 작품 목록) → 더 추가할 작품 → 취향 소개 → 휴대폰 인증 → 매칭 켜짐(profiles.match_active)
// 앞의 세 단계는 건너뛸 수 있다. 이미 평가한 목록 작품 · 써 둔 취향 소개는 미리 채운다.
// 휴대폰 인증은 건너뛸 수 없다 (모르는 사람과 대화하는 기능이라). 이미 인증한 사람은 인증 단계가 없다.
// 로그인 · 온보딩은 proxy가 먼저 확인한다 (lib/supabase/proxy.ts). 이미 매칭 중이면 /match로
import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { loadStarterGroups } from "@/app/onboarding/starter";
import { loginPath } from "@/lib/nextPath";
import { createClient } from "@/lib/supabase/server";
import type { Rating } from "@/lib/types";
import MatchSetupFlow from "./MatchSetupFlow";

export const metadata: Metadata = { title: "매칭 시작하기 · BINGO" };

export default function MatchStartPage() {
  return (
    <main className="flex min-h-screen flex-col px-6 py-8">
      <Suspense fallback={<p className="text-sm text-zinc-500">불러오는 중…</p>}>
        <MatchStartGate />
      </Suspense>
    </main>
  );
}

async function MatchStartGate() {
  await connection();
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect(loginPath("/match/start"));

  const { data: profile } = await supabase
    .from("profiles")
    .select("preference, match_active")
    .eq("id", user.id)
    .single();
  if (profile?.match_active) redirect("/match");

  const starterGroups = await loadStarterGroups(supabase);
  const starterIds = starterGroups.flatMap((g) => g.items.map((i) => i.work.id));
  const { data: rated } = await supabase
    .from("user_works")
    .select("work_id, rating")
    .eq("user_id", user.id)
    .in("work_id", starterIds)
    .not("rating", "is", null)
    .overrideTypes<{ work_id: string; rating: Rating }[], { merge: false }>();

  return (
    <MatchSetupFlow
      userId={user.id}
      starterGroups={starterGroups}
      initialStarterRatings={Object.fromEntries((rated ?? []).map((r) => [r.work_id, r.rating]))}
      initialPreference={profile?.preference ?? ""}
      phoneVerified={!!user.phone && !!user.phone_confirmed_at}
    />
  );
}
