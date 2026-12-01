// 서버(page.tsx, route.ts, Server Action)에서 쓰는 Supabase 연결
// 사용: const supabase = await createClient()
// - 요청마다 새로 만든다 (여러 요청이 하나를 같이 쓰면 안 됨)
// - 로그인 쿠키를 읽으므로, 화면에서 쓸 때는 그 부분을 <Suspense>로 감싼다 (cacheComponents 규칙)
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

export async function createClient() {
  const cookieStore = await cookies();

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options),
            );
          } catch {
            // Server Component에서는 쿠키를 쓸 수 없어서 무시한다.
            // 로그인 세션 갱신은 proxy.ts가 대신 해 준다.
          }
        },
      },
    },
  );
}
