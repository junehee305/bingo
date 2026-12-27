-- 휴대폰 인증 2/2: 인증한 사람만 메시지 읽기 · 보내기 (담당: 남길) — 2026-12-27
-- ▶ 실행 시점: 인증 화면이 배포되고, 배포 사이트에서 실제 문자로 인증이 되는 것을 확인한 뒤.
--   ⚠️ 먼저 실행하면 인증할 화면이 없어서 모든 사용자의 채팅이 막힌다.
-- Supabase 대시보드 > SQL Editor에서 이 파일 전체를 한 번 실행한다. (여러 번 실행해도 안전)
-- 칸 · 테이블 추가나 삭제 없음. 저장된 메시지는 그대로 있고, 인증하면 다시 보인다.
--
-- 원래 정책 (되돌릴 때 이걸로 다시 만든다):
--   drop policy if exists "messages_select_participant" on public.messages;
--   create policy "messages_select_participant" on public.messages for select to authenticated
--     using (
--       exists (
--         select 1 from public.matches m
--         where m.id = messages.match_id and auth.uid() in (m.user_a, m.user_b)
--       )
--       and not exists (
--         select 1 from public.user_blocks b
--         where b.blocker_id = auth.uid()
--           and b.blocked_id = messages.sender_id
--           and messages.created_at >= b.created_at
--           and (b.unblocked_at is null or messages.created_at < b.unblocked_at)
--       )
--     );
--   drop policy if exists "messages_insert_participant" on public.messages;
--   create policy "messages_insert_participant" on public.messages for insert to authenticated
--     with check (
--       sender_id = auth.uid()
--       and exists (
--         select 1 from public.matches m
--         where m.id = match_id and auth.uid() in (m.user_a, m.user_b)
--       )
--     );

begin;

-- 1. 지금 로그인한 사람이 휴대폰 인증을 했는지. 본인 것만 알 수 있다 (다른 사람 id를 넣을 수 없음)
--    auth.users는 일반 사용자가 못 읽으므로 security definer로 참/거짓만 돌려준다
create or replace function public.is_phone_verified()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from auth.users u
    where u.id = auth.uid() and u.phone <> '' and u.phone_confirmed_at is not null
  );
$$;

revoke all on function public.is_phone_verified() from public, anon;
grant execute on function public.is_phone_verified() to authenticated;

-- 2. 메시지 읽기: 기존 조건(당사자 + 차단 중 메시지 제외) + 휴대폰 인증
--    (select …)로 감싸면 메시지마다가 아니라 조회 한 번에 한 번만 확인한다
drop policy if exists "messages_select_participant" on public.messages;
create policy "messages_select_participant" on public.messages for select to authenticated
  using (
    (select public.is_phone_verified())
    and exists (
      select 1 from public.matches m
      where m.id = messages.match_id and auth.uid() in (m.user_a, m.user_b)
    )
    and not exists (
      select 1 from public.user_blocks b
      where b.blocker_id = auth.uid()
        and b.blocked_id = messages.sender_id
        and messages.created_at >= b.created_at
        and (b.unblocked_at is null or messages.created_at < b.unblocked_at)
    )
  );

-- 3. 메시지 보내기: 기존 조건(본인 이름 + 당사자) + 휴대폰 인증
drop policy if exists "messages_insert_participant" on public.messages;
create policy "messages_insert_participant" on public.messages for insert to authenticated
  with check (
    (select public.is_phone_verified())
    and sender_id = auth.uid()
    and exists (
      select 1 from public.matches m
      where m.id = messages.match_id and auth.uid() in (m.user_a, m.user_b)
    )
  );

commit;

-- 확인: 두 줄이 나오고 둘 다 needs_phone = true면 성공
select policyname, cmd, coalesce(qual, with_check) like '%is_phone_verified%' as needs_phone
from pg_policies where schemaname = 'public' and tablename = 'messages' order by policyname;
