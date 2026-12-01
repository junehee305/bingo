// Next.js 16의 proxy (예전 이름: middleware). 모든 요청 전에 실행된다.
// 지금은 Supabase 로그인 세션 갱신만 한다.
import type { NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/proxy";

export async function proxy(request: NextRequest) {
  return updateSession(request);
}

export const config = {
  // 정적 파일·이미지는 건너뛴다
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
