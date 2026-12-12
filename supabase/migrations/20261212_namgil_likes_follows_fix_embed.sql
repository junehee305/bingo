-- 좋아요 · 팔로우 테이블 고치기 (담당: 남길) — 2026-12-12
-- 문제: 20261212_namgil_likes_follows.sql을 실행한 뒤 홈 · 게시판 · 프로필에서
--   "Could not embed because more than one relationship was found for 'posts' and 'profiles'" (PGRST201) 오류.
--   post_likes의 기본 키가 (post_id, user_id)라서 Supabase(PostgREST)가 post_likes를 "posts와 profiles를 잇는 연결 테이블"로 보고,
--   기존 조회 posts → author:profiles(...)가 글쓴이(posts.author_id)인지 좋아요 누른 사람(post_likes)인지 헷갈린다.
--   follows도 같은 이유로 profiles ↔ profiles 연결 테이블로 보인다.
-- 해결: 두 테이블의 기본 키를 따로 만든 id 칸으로 바꾸고, 원래 두 칸은 unique(중복 금지)로 남긴다.
--   PostgREST는 기본 키에 포함된 외래 키만 연결 테이블로 보므로, 이렇게 하면 연결 테이블로 보지 않는다. 중복 방지는 그대로.
--   두 테이블 모두 이 작업 직후라 데이터가 거의 없고, 칸 이름 변경 · 삭제, 테이블 삭제는 없다 (기본 키 제약만 바꾼다).
-- Supabase 대시보드 > SQL Editor에서 이 파일 전체를 한 번 실행한다. (여러 번 실행해도 안전)

-- 1. post_likes: 기본 키 (post_id, user_id) → id, (post_id, user_id)는 unique
alter table public.post_likes add column if not exists id uuid not null default gen_random_uuid();

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'post_likes_post_id_user_id_key') then
    alter table public.post_likes add constraint post_likes_post_id_user_id_key unique (post_id, user_id);
  end if;
  if exists (
    select 1 from pg_constraint c join pg_attribute a on a.attrelid = c.conrelid and a.attnum = any (c.conkey)
    where c.conname = 'post_likes_pkey' and a.attname = 'post_id'
  ) then
    alter table public.post_likes drop constraint post_likes_pkey;
    alter table public.post_likes add constraint post_likes_pkey primary key (id);
  end if;
end $$;

-- 2. follows: 기본 키 (follower_id, following_id) → id, (follower_id, following_id)는 unique
alter table public.follows add column if not exists id uuid not null default gen_random_uuid();

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'follows_follower_id_following_id_key') then
    alter table public.follows add constraint follows_follower_id_following_id_key unique (follower_id, following_id);
  end if;
  if exists (
    select 1 from pg_constraint c join pg_attribute a on a.attrelid = c.conrelid and a.attnum = any (c.conkey)
    where c.conname = 'follows_pkey' and a.attname = 'follower_id'
  ) then
    alter table public.follows drop constraint follows_pkey;
    alter table public.follows add constraint follows_pkey primary key (id);
  end if;
end $$;

-- 3. Supabase(PostgREST)가 바뀐 구조를 바로 다시 읽게 한다
notify pgrst, 'reload schema';

-- 확인: 네 줄이 나오면 성공 (두 테이블 모두 pkey = id, unique = 원래 두 칸)
select conrelid::regclass as table_name, conname, pg_get_constraintdef(oid) as definition
from pg_constraint
where conrelid in ('public.post_likes'::regclass, 'public.follows'::regclass) and contype in ('p', 'u')
order by 1, 2;
