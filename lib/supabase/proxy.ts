// proxy.ts(프로젝트 루트)에서 부르는 함수: 요청마다 로그인 세션을 확인하고, 만료가 가까우면 갱신해서 쿠키에 다시 써 준다.
// 로그인 안 한 사람을 /login으로 보내는 규칙은 로그인 작업 때 여기에 추가한다. (app/login/README.md)
import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet, headers) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value),
          );
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
          // 로그인 쿠키가 담긴 응답이 다른 사람에게 캐시되지 않게 하는 헤더
          Object.entries(headers).forEach(([key, value]) =>
            response.headers.set(key, value),
          );
        },
      },
    },
  );

  // 이 호출이 세션을 확인·갱신한다. 이 줄과 createServerClient 사이에 다른 코드를 넣지 않는다.
  await supabase.auth.getClaims();

  return response;
}
