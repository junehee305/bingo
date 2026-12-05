-- 비슷한 취향 매칭 (담당: 준희) — 2026-12-05
-- 1) matches.match_type에 'taste'(비슷한 취향) 추가
-- 2) 취향 카드 테이블 taste_profiles 새로 만들기 (사람마다 1장, AI가 정리한 취향 태그 + 한 줄 요약)
-- Supabase 대시보드 > SQL Editor에서 이 파일 전체를 한 번 실행한다. (여러 번 실행해도 안전)

-- 1. 매칭 종류: common 같은 평가 / different 다른 평가 / taste 비슷한 취향 / direct 프로필에서 대화
alter table public.matches drop constraint if exists matches_match_type_check;
alter table public.matches add constraint matches_match_type_check
  check (match_type in ('common', 'different', 'taste', 'direct'));

-- 2. 취향 카드
create table if not exists public.taste_profiles (
  user_id      uuid primary key references public.profiles(id) on delete cascade,
  tags         text[] not null default '{}',   -- 취향 태그 (lib/match/taste.ts의 TASTE_TAGS 중에서)
  summary      text,                            -- 취향 한 줄 요약
  source_hash  text,                            -- 만들 때 쓴 재료의 지문: 재료가 바뀌었을 때만 다시 만든다
  updated_at   timestamptz not null default now()
);

alter table public.taste_profiles enable row level security;

-- 로그인 사용자는 조회 가능 (매칭 카드에 겹치는 태그를 보여 주려고)
drop policy if exists "taste_profiles_select" on public.taste_profiles;
create policy "taste_profiles_select" on public.taste_profiles
  for select to authenticated using (true);

-- 생성 · 수정 · 삭제는 본인 데이터만 (실제 생성은 서버가 서비스 키로 한다)
drop policy if exists "taste_profiles_insert_own" on public.taste_profiles;
create policy "taste_profiles_insert_own" on public.taste_profiles
  for insert to authenticated with check (auth.uid() = user_id);

drop policy if exists "taste_profiles_update_own" on public.taste_profiles;
create policy "taste_profiles_update_own" on public.taste_profiles
  for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "taste_profiles_delete_own" on public.taste_profiles;
create policy "taste_profiles_delete_own" on public.taste_profiles
  for delete to authenticated using (auth.uid() = user_id);
