-- 공개 피드 + 매칭 참여 여부 (담당: 준희) — 2026-12-28
-- ▶ 실행 시점: 코드를 main에 합치기 전. Supabase 대시보드 > SQL Editor에서 이 파일 전체를 한 번 실행한다.
--   (main에 합친 뒤에는 다시 실행하지 않는다: 1번 update가 그 사이 매칭을 끈 사람을 다시 켠다)
--
-- 1) 칸 추가: profiles.match_active — "매칭 시작하기"를 누른 사람만 오후 6시 매칭에 들어간다
--    기존에 온보딩을 끝낸 사람은 켜 둔 상태(true)로 시작한다
-- 2) 로그인 안 한 사람(anon)도 홈 피드 · 게시판 · 글 상세를 볼 수 있게 조회 정책 추가
--    - 기존 정책은 바꾸지 않고 anon용 조회 정책만 새로 만든다 (로그인한 사람 정책은 그대로)
--    - 생성 · 수정 · 삭제 정책은 추가하지 않는다 (로그인 안 한 사람은 아무것도 못 씀)
--    - profiles: anon은 id · 닉네임 · 프사 칸만 읽을 수 있다 (취향 소개 · 접속 시각 등은 로그인해야 보임)
--    - user_works: anon은 "그 작품에 글을 쓴 사람의 평가"만 읽을 수 있다 (글 카드의 평가 표시용)
--      → 다른 사람이 평가한 작품 목록 전체는 로그인해야 보인다 (프로필은 로그인 필요)
--
-- 되돌리기 (원래 상태: anon 조회 정책 없음, profiles는 anon도 테이블 전체 권한(Supabase 기본값)이지만 정책이 없어서 0행):
--   drop policy if exists "profiles_select_anon" on public.profiles;
--   drop policy if exists "works_select_anon" on public.works;
--   drop policy if exists "posts_select_anon" on public.posts;
--   drop policy if exists "comments_select_anon" on public.comments;
--   drop policy if exists "post_likes_select_anon" on public.post_likes;
--   drop policy if exists "user_works_select_anon" on public.user_works;
--   grant select on public.profiles to anon;

-- 1. 매칭 참여 여부
alter table public.profiles add column if not exists match_active boolean not null default false;
-- 기존에 온보딩을 끝낸 사람은 매칭을 켠 상태로
update public.profiles set match_active = true where onboarded and not match_active;

-- 2. 로그인 안 한 사람의 조회
-- 2-1. profiles: 칸 단위 권한. 테이블 전체 조회 권한을 빼고 공개해도 되는 칸만 준다
revoke select on public.profiles from anon;
grant select (id, nickname, avatar_url) on public.profiles to anon;
drop policy if exists "profiles_select_anon" on public.profiles;
create policy "profiles_select_anon" on public.profiles for select to anon using (true);

-- 2-2. 작품 · 글 · 댓글 · 좋아요: 조회만
drop policy if exists "works_select_anon" on public.works;
create policy "works_select_anon" on public.works for select to anon using (true);

drop policy if exists "posts_select_anon" on public.posts;
create policy "posts_select_anon" on public.posts for select to anon using (true);

drop policy if exists "comments_select_anon" on public.comments;
create policy "comments_select_anon" on public.comments for select to anon using (true);

drop policy if exists "post_likes_select_anon" on public.post_likes;
create policy "post_likes_select_anon" on public.post_likes for select to anon using (true);

-- 2-3. user_works: 그 작품에 글을 쓴 사람의 평가만 (글 카드 · 작품별 게시판에 보이는 평가)
drop policy if exists "user_works_select_anon" on public.user_works;
create policy "user_works_select_anon" on public.user_works for select to anon
  using (
    rating is not null
    and exists (
      select 1 from public.posts p
      where p.author_id = user_works.user_id and p.work_id = user_works.work_id
    )
  );

-- 확인 1: match_active 칸이 생기고, 온보딩 끝낸 사람 수 = 켜진 사람 수
select count(*) filter (where onboarded) as onboarded, count(*) filter (where match_active) as match_active from public.profiles;
-- 확인 2: anon 조회 정책 6개
select tablename, policyname from pg_policies where schemaname = 'public' and policyname like '%_select_anon' order by tablename;
