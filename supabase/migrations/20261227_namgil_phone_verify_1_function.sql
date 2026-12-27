-- 휴대폰 인증 1/2: 인증하다 만 기록 비우기 함수 (담당: 남길) — 2026-12-27
-- ▶ 실행 시점: 코드를 main에 합치기 전. (기존 화면에는 영향 없음)
-- Supabase 대시보드 > SQL Editor에서 이 파일 전체를 한 번 실행한다. (여러 번 실행해도 안전)
-- 칸 · 테이블 추가나 삭제 없음.
--
-- 왜 필요한가: Supabase는 인증번호를 확인할 때 로그인한 사람이 아니라 auth.users.phone_change(인증 중인 번호)로 계정을 찾는다.
-- 같은 번호로 인증하다 만 다른 계정이 있으면 그 계정이 잡혀서 인증이 막히거나 엉뚱한 계정이 인증될 수 있다.
-- 그래서 새로 요청하기 직전에 "다른 계정의, 같은 번호의, 아직 끝나지 않은" 시도만 비운다.
-- 이미 인증을 마친 번호(auth.users.phone)는 건드리지 않는다.
-- https://supabase.com/docs/guides/troubleshooting/unexpected-behavior-with-authupdateuser-phone-phone-linked-to-incorrect-user-id-45368f
create or replace function public.clear_pending_phone(p_phone text)
returns void
language sql volatile security definer set search_path = ''
as $$
  update auth.users
  set phone_change = '', phone_change_token = ''
  where auth.uid() is not null
    and id <> auth.uid()
    and phone_change <> ''
    and phone_change = ltrim(p_phone, '+');   -- Supabase는 번호를 + 없이 저장한다 (821012345678)
$$;

-- 로그인한 사람만 부를 수 있게
revoke all on function public.clear_pending_phone(text) from public, anon;
grant execute on function public.clear_pending_phone(text) to authenticated;

-- 확인: 한 줄이 나오고 login_can = true, anon_can = false면 성공
select p.proname,
  has_function_privilege('authenticated', p.oid, 'execute') as login_can,
  has_function_privilege('anon', p.oid, 'execute') as anon_can
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public' and p.proname = 'clear_pending_phone';
