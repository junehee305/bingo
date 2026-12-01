import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";

// 첫 화면 (담당: 준희). 지금은 Supabase 연결 확인용.
// 나중에 로그인 여부에 따라 /login 또는 /board로 보내도록 바꾼다. (app/login/README.md)
export default function Home() {
  return (
    <main className="p-6">
      <h1 className="text-2xl font-bold">BINGO</h1>
      <p className="mt-1 text-sm text-gray-500">
        같은 작품, 다른 관점을 나누는 감상 공유
      </p>

      <section className="mt-6 rounded-lg border p-4 text-sm">
        <h2 className="font-semibold">Supabase 연결 확인</h2>
        <Suspense fallback={<p className="mt-2 text-gray-500">확인 중…</p>}>
          <WorksCount />
        </Suspense>
      </section>
    </main>
  );
}

// 로그인 쿠키를 읽으므로 <Suspense> 안에서만 쓴다 (cacheComponents 규칙)
async function WorksCount() {
  const supabase = await createClient();
  const { count, error } = await supabase
    .from("works")
    .select("*", { count: "exact", head: true });

  if (error) {
    return <p className="mt-2 text-red-600">❌ 연결 실패: {error.message}</p>;
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  return (
    <div className="mt-2 space-y-1">
      <p className="text-green-700">✅ 연결됨 · works {count ?? 0}개</p>
      {!user && (
        <p className="text-gray-500">
          로그인 전이라 0개로 보일 수 있어요. (works는 로그인한 사람만 볼 수 있는 보안 규칙)
        </p>
      )}
    </div>
  );
}
