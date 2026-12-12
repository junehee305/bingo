-- =========================================================
-- 구글 프로필 사진을 BINGO 프사로 쓰지 않기 — 담당: 준희 (칸 · 테이블 · RLS 변경 없음)
-- Supabase 대시보드 > SQL Editor 에 통째로 붙여넣고 Run. 다시 실행해도 결과는 같다.
--
-- 왜: 구글로 가입하면 가입 트리거(handle_new_user)가 구글 계정 사진을 profiles.avatar_url에 넣어서
--     처음 프사가 구글 사진이 된다. BINGO 프사는 감상한 작품 표지 중에서 고르는 것이라(app/profile/AvatarPicker)
--     처음에는 기본 아이콘(avatar_url = null)으로 시작하게 한다.
--
-- 원래 함수 (되돌릴 때 이걸로 다시 create or replace, migrations/20261209_junehee_google_signup_nickname.sql):
--   insert into public.profiles (id, avatar_url)
--   values (new.id, new.raw_user_meta_data ->> 'avatar_url');
-- =========================================================

-- 1. 앞으로 가입하는 사람: 프사 없이(기본 아이콘) 프로필을 만든다
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  -- nickname은 비워 두고 온보딩에서 정한다 (unique 충돌로 가입이 실패하지 않게)
  -- avatar_url도 비워 둔다: 구글 사진 대신 기본 아이콘, 프사는 프로필에서 작품 표지로 고른다
  insert into public.profiles (id)
  values (new.id);
  return new;
end;
$$;

-- 2. 이미 가입한 사람: 프사가 구글 사진 그대로면 기본 아이콘으로 바꾼다
--    구글 사진 주소(googleusercontent.com)만 바꾸고, 작품 표지로 직접 고른 프사는 그대로 둔다
update public.profiles
set avatar_url = null
where avatar_url like '%googleusercontent.com%';
