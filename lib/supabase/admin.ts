// 서비스 키(관리자 권한) Supabase 연결 — 서버 전용. 보안 규칙(RLS)을 무시하고 모든 데이터를 읽고 쓴다.
// ⚠️ app/api의 route.ts처럼 서버에서만 import한다. 화면('use client')이나 page.tsx에서 쓰지 않는다.
//    관리자 화면(app/admin)은 조회 함수 파일(queries.ts)에서 관리자인지 확인한 뒤에만 쓴다.
// 지금 쓰는 곳: app/api/match (모든 사람의 평가를 읽고, 남의 매칭을 저장해야 해서)
//              app/profile/actions.ts (회원 탈퇴: 로그인 계정 삭제는 관리자 권한만 가능)
//              app/contact/actions.ts (문의 횟수 제한: events는 조회 정책이 없어 앱에서 못 셈)
//              app/admin (관리자 화면: 모든 사람의 매칭 조회, 대시보드 개수 · 가입 이메일)
// 키 이름에 NEXT_PUBLIC_이 없어서 브라우저로는 값이 넘어가지 않는다 (실수로 import해도 아래에서 에러).
import { createClient } from "@supabase/supabase-js";

export function createAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("SUPABASE_SERVICE_ROLE_KEY가 설정되지 않았어요 (.env.local · Vercel 환경 변수)");
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}
