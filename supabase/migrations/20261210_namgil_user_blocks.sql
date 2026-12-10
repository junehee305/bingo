-- 사용자 차단 (담당: 남길) — 2026-12-10
-- 1) 새 테이블 user_blocks: 누가 누구를 언제 차단했고 언제 해제했는지
-- 2) messages 조회 보안 규칙 수정: 내가 차단한 사람이 차단 중에 보낸 메시지는 나에게 안 보이게
--    (상대는 평소처럼 보내고 저장도 된다. 상대는 차단 여부를 알 수 없다. 실시간 받기도 이 규칙을 따른다)
-- 칸 이름 변경 · 삭제, 테이블 삭제 없음.
-- Supabase 대시보드 > SQL Editor에서 이 파일 전체를 한 번 실행한다. (여러 번 실행해도 안전)
--
-- 원래 정책 (되돌릴 때 이걸로 다시 만든다):
--   create policy "messages_select_participant" on public.messages for select to authenticated
--     using (exists (
--       select 1 from public.matches m
--       where m.id = match_id and auth.uid() in (m.user_a, m.user_b)
--     ));

-- 1. 차단 기록
--    차단을 해제해도 행을 지우지 않고 unblocked_at만 채운다 → 차단 중에 온 메시지는 해제 후에도 계속 안 보인다
--    지금 차단 중 = unblocked_at이 비어 있는 행 (두 사람 사이에 하나만)
create table if not exists public.user_blocks (
  id            uuid primary key default gen_random_uuid(),
  blocker_id    uuid not null references public.profiles(id) on delete cascade,  -- 차단한 사람
  blocked_id    uuid not null references public.profiles(id) on delete cascade,  -- 차단당한 사람
  created_at    timestamptz not null default now(),                              -- 차단한 시각
  unblocked_at  timestamptz,                                                     -- 차단 해제한 시각 (차단 중이면 비어 있음)
  check (blocker_id <> blocked_id)
);

create unique index if not exists user_blocks_active_idx
  on public.user_blocks (blocker_id, blocked_id) where unblocked_at is null;   -- 같은 사람을 두 번 차단 중일 수 없게
create index if not exists user_blocks_blocker_idx on public.user_blocks (blocker_id, blocked_id);

alter table public.user_blocks enable row level security;

-- 조회는 차단한 본인만 (팀 기본 정책 "로그인 사용자는 조회 가능"보다 좁힘: 상대가 차단 여부를 알 수 없게)
drop policy if exists "user_blocks_select_own" on public.user_blocks;
create policy "user_blocks_select_own" on public.user_blocks
  for select to authenticated using (blocker_id = auth.uid());

-- 생성 · 수정(해제) · 삭제는 본인 데이터만
drop policy if exists "user_blocks_insert_own" on public.user_blocks;
create policy "user_blocks_insert_own" on public.user_blocks
  for insert to authenticated with check (blocker_id = auth.uid());

drop policy if exists "user_blocks_update_own" on public.user_blocks;
create policy "user_blocks_update_own" on public.user_blocks
  for update to authenticated using (blocker_id = auth.uid()) with check (blocker_id = auth.uid());

drop policy if exists "user_blocks_delete_own" on public.user_blocks;
create policy "user_blocks_delete_own" on public.user_blocks
  for delete to authenticated using (blocker_id = auth.uid());

-- 2. messages 조회: 대화 당사자 + 내가 차단한 사람이 차단 중(차단 시각 ~ 해제 시각)에 보낸 메시지는 제외
drop policy if exists "messages_select_participant" on public.messages;
create policy "messages_select_participant" on public.messages for select to authenticated
  using (
    exists (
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

-- 확인: 두 줄이 나오면 성공 (user_blocks의 rls_on = true)
select c.relname as table_name, c.relrowsecurity as rls_on,
  (select count(*) from pg_policies p where p.schemaname = 'public' and p.tablename = c.relname) as policies
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relname in ('user_blocks', 'messages');
