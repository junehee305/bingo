-- =========================================================
-- 구글 가입 시 닉네임 충돌 막기 — 담당: 준희 (칸 · 테이블 · RLS 변경 없음, 가입 트리거 함수만 바꿈)
-- Supabase 대시보드 > SQL Editor 에 통째로 붙여넣고 Run. 다시 실행해도 결과는 같다.
--
-- 왜: 가입하면 트리거(handle_new_user)가 profiles를 자동으로 만드는데,
--     지금은 nickname에 구글 이름(예: "김민수")을 넣는다. nickname은 중복이 안 되는 칸(unique)이라
--     같은 구글 이름을 가진 두 번째 사람은 가입 자체가 실패한다.
--     닉네임은 어차피 온보딩에서 새로 정하므로(app/onboarding) 가입 때는 비워 둔다.
--
-- 원래 함수 (되돌릴 때 이걸로 다시 create or replace):
--   insert into public.profiles (id, nickname, avatar_url)
--   values (new.id, new.raw_user_meta_data ->> 'name', new.raw_user_meta_data ->> 'avatar_url');
-- =========================================================

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  -- nickname은 비워 두고 온보딩에서 정한다 (unique 충돌로 가입이 실패하지 않게)
  insert into public.profiles (id, avatar_url)
  values (
    new.id,
    new.raw_user_meta_data ->> 'avatar_url'
  );
  return new;
end;
$$;
