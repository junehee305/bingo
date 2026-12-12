-- 글 좋아요 · 팔로우 (담당: 남길) — 2026-12-12
-- 1) 새 테이블 post_likes: 누가 어떤 글에 좋아요를 눌렀는지 (좋아요 취소 = 행 삭제)
-- 2) 새 테이블 follows: 누가 누구를 팔로우하는지 (언팔로우 = 행 삭제)
-- 칸 이름 변경 · 삭제, 테이블 삭제, 기존 정책 수정 없음.
-- Supabase 대시보드 > SQL Editor에서 이 파일 전체를 한 번 실행한다. (여러 번 실행해도 안전)

-- 1. 글 좋아요
--    같은 사람이 같은 글에 두 번 누를 수 없다 (unique)
--    기본 키는 따로 만든 id: (post_id, user_id)를 기본 키로 하면 Supabase가 posts ↔ profiles 연결 테이블로 보고
--    기존 조회 posts → author:profiles(...)가 오류(PGRST201)가 난다 (20261212_namgil_likes_follows_fix_embed.sql 참고)
--    글이 지워지거나 누른 사람이 탈퇴하면 좋아요도 같이 지워진다 (on delete cascade)
create table if not exists public.post_likes (
  id          uuid primary key default gen_random_uuid(),
  post_id     uuid not null references public.posts(id) on delete cascade,
  user_id     uuid not null references public.profiles(id) on delete cascade,  -- 좋아요 누른 사람
  created_at  timestamptz not null default now(),
  unique (post_id, user_id)
);

create index if not exists post_likes_user_id_idx on public.post_likes (user_id, created_at desc);  -- 내가 좋아요한 글 찾기

alter table public.post_likes enable row level security;

-- 조회: 로그인한 사람 누구나 (좋아요 수 세기)
drop policy if exists "post_likes_select" on public.post_likes;
create policy "post_likes_select" on public.post_likes
  for select to authenticated using (true);

-- 누르기 · 취소: 본인 좋아요만 (수정은 할 일이 없어서 정책을 만들지 않는다 = 아무도 못 함)
drop policy if exists "post_likes_insert_own" on public.post_likes;
create policy "post_likes_insert_own" on public.post_likes
  for insert to authenticated with check (user_id = auth.uid());

drop policy if exists "post_likes_delete_own" on public.post_likes;
create policy "post_likes_delete_own" on public.post_likes
  for delete to authenticated using (user_id = auth.uid());

-- 2. 팔로우
--    같은 사람을 두 번 팔로우할 수 없고 (unique, 기본 키는 위와 같은 이유로 따로 만든 id), 자기 자신은 팔로우할 수 없다 (check)
--    둘 중 한 명이 탈퇴하면 팔로우 관계도 같이 지워진다 (on delete cascade)
create table if not exists public.follows (
  id            uuid primary key default gen_random_uuid(),
  follower_id   uuid not null references public.profiles(id) on delete cascade,  -- 팔로우 하는 사람
  following_id  uuid not null references public.profiles(id) on delete cascade,  -- 팔로우 받는 사람
  created_at    timestamptz not null default now(),
  unique (follower_id, following_id),
  check (follower_id <> following_id)
);

create index if not exists follows_following_id_idx on public.follows (following_id, created_at desc);  -- 팔로워 목록 · 수

alter table public.follows enable row level security;

-- 조회: 로그인한 사람 누구나 (프로필의 팔로워 · 팔로잉 수와 목록)
drop policy if exists "follows_select" on public.follows;
create policy "follows_select" on public.follows
  for select to authenticated using (true);

-- 팔로우 · 언팔로우: 내가 하는 팔로우만
drop policy if exists "follows_insert_own" on public.follows;
create policy "follows_insert_own" on public.follows
  for insert to authenticated with check (follower_id = auth.uid());

drop policy if exists "follows_delete_own" on public.follows;
create policy "follows_delete_own" on public.follows
  for delete to authenticated using (follower_id = auth.uid());

-- 확인: 두 줄이 나오고 둘 다 rls_on = true, policies = 3 이면 성공
select c.relname as table_name, c.relrowsecurity as rls_on,
  (select count(*) from pg_policies p where p.schemaname = 'public' and p.tablename = c.relname) as policies
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relname in ('post_likes', 'follows');
