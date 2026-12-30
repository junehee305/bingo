-- 글 읽음 기록 (담당: 하연) — 2026-12-31
-- 새 테이블 post_reads: 누가 어떤 글을 읽었는지 (글 상세 화면을 열면 기록, 다시 열면 read_at만 갱신)
-- 홈 "추천" 탭 · 작품별 게시판에서 "안 읽은 글"을 위로 올리는 데 쓴다 (app/board/queries.ts rankPosts)
-- 칸 이름 변경 · 삭제, 테이블 삭제, 기존 정책 수정 없음.
-- Supabase 대시보드 > SQL Editor에서 이 파일 전체를 한 번 실행한다. (여러 번 실행해도 안전)

-- 같은 사람이 같은 글을 두 줄로 남기지 않는다 (unique)
-- 기본 키는 따로 만든 id: (post_id, user_id)를 기본 키로 하면 Supabase가 posts ↔ profiles 연결 테이블로 보고
-- 기존 조회 posts → author:profiles(...)가 오류(PGRST201)가 난다 (20261212_namgil_likes_follows_fix_embed.sql 참고)
-- 글이 지워지거나 읽은 사람이 탈퇴하면 기록도 같이 지워진다 (on delete cascade)
create table if not exists public.post_reads (
  id        uuid primary key default gen_random_uuid(),
  user_id   uuid not null references public.profiles(id) on delete cascade,  -- 읽은 사람
  post_id   uuid not null references public.posts(id) on delete cascade,     -- 읽은 글
  read_at   timestamptz not null default now(),                              -- 마지막으로 읽은 시각
  unique (user_id, post_id)
);

alter table public.post_reads enable row level security;

-- 읽은 기록은 개인 정보라 조회도 본인 것만 (남이 내가 무엇을 읽었는지 볼 수 없게)
drop policy if exists "post_reads_select_own" on public.post_reads;
create policy "post_reads_select_own" on public.post_reads
  for select to authenticated using (user_id = auth.uid());

drop policy if exists "post_reads_insert_own" on public.post_reads;
create policy "post_reads_insert_own" on public.post_reads
  for insert to authenticated with check (user_id = auth.uid());

-- 다시 읽으면 read_at을 바꾼다 (upsert)
drop policy if exists "post_reads_update_own" on public.post_reads;
create policy "post_reads_update_own" on public.post_reads
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "post_reads_delete_own" on public.post_reads;
create policy "post_reads_delete_own" on public.post_reads
  for delete to authenticated using (user_id = auth.uid());

-- 확인: 한 줄이 나오고 rls_on = true, policies = 4 이면 성공
select c.relname as table_name, c.relrowsecurity as rls_on,
  (select count(*) from pg_policies p where p.schemaname = 'public' and p.tablename = c.relname) as policies
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relname = 'post_reads';
