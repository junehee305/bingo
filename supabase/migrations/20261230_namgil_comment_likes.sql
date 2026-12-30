-- 댓글 좋아요 (담당: 남길) — 2026-12-30
-- 새 테이블 comment_likes: 누가 어떤 댓글 · 답글에 좋아요를 눌렀는지 (좋아요 취소 = 행 삭제). 글 좋아요(post_likes)와 같은 구조.
-- 기존 테이블 · 칸 · 정책은 바꾸지 않는다.
-- ▶ 코드를 main에 합치기 전에 Supabase 대시보드 > SQL Editor에서 이 파일 전체를 한 번 실행한다. (여러 번 실행해도 안전)

-- 같은 사람이 같은 댓글에 두 번 누를 수 없다 (unique)
-- 기본 키는 따로 만든 id: (comment_id, user_id)를 기본 키로 하면 Supabase가 comments ↔ profiles 연결 테이블로 보고
-- 기존 조회 comments → author:profiles(...)가 오류(PGRST201)가 난다 (20261212_namgil_likes_follows_fix_embed.sql 참고)
-- 댓글이 완전히 지워지거나 누른 사람이 탈퇴하면 좋아요도 같이 지워진다 (on delete cascade)
create table if not exists public.comment_likes (
  id          uuid primary key default gen_random_uuid(),
  comment_id  uuid not null references public.comments(id) on delete cascade,
  user_id     uuid not null references public.profiles(id) on delete cascade,  -- 좋아요 누른 사람
  created_at  timestamptz not null default now(),
  unique (comment_id, user_id)
);

create index if not exists comment_likes_user_id_idx on public.comment_likes (user_id, created_at desc);  -- 내가 좋아요한 댓글 찾기

alter table public.comment_likes enable row level security;

-- 조회: 로그인한 사람 누구나 + 로그인 안 한 사람(글 상세가 공개라서 좋아요 수가 보여야 한다). post_likes와 같다
drop policy if exists "comment_likes_select" on public.comment_likes;
create policy "comment_likes_select" on public.comment_likes
  for select to authenticated using (true);

drop policy if exists "comment_likes_select_anon" on public.comment_likes;
create policy "comment_likes_select_anon" on public.comment_likes
  for select to anon using (true);

-- 누르기 · 취소: 본인 좋아요만 (수정은 할 일이 없어서 정책을 만들지 않는다 = 아무도 못 함)
drop policy if exists "comment_likes_insert_own" on public.comment_likes;
create policy "comment_likes_insert_own" on public.comment_likes
  for insert to authenticated with check (user_id = auth.uid());

drop policy if exists "comment_likes_delete_own" on public.comment_likes;
create policy "comment_likes_delete_own" on public.comment_likes
  for delete to authenticated using (user_id = auth.uid());

-- Supabase(PostgREST)가 새 테이블을 바로 읽게 한다
notify pgrst, 'reload schema';

-- 확인: 한 줄이 나오고 rls_on = true, policies = 4면 성공
select c.relname as table_name, c.relrowsecurity as rls_on,
  (select count(*) from pg_policies p where p.schemaname = 'public' and p.tablename = c.relname) as policies
from pg_class c join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relname = 'comment_likes';
