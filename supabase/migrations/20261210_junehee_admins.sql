-- 관리자 목록 (담당: 준희) — 2026-12-10
-- 새 테이블 admins: 여기 있는 사람만 /admin 화면을 볼 수 있다 (lib/admin.ts)
-- Supabase 대시보드 > SQL Editor에서 이 파일 전체를 한 번 실행한다. (여러 번 실행해도 안전)
--
-- ⚠️ 보통은 "본인 데이터는 본인이 생성 · 수정 · 삭제" 정책을 넣지만, 여기서는 일부러 뺐다.
--    넣으면 누구나 자기 자신을 관리자로 추가할 수 있다. 추가 · 삭제는 서버(서비스 키)만 한다.
-- 첫 관리자는 SQL Editor에서 따로 넣는다 (저장소가 공개라 이메일을 여기 적지 않는다).

create table if not exists public.admins (
  user_id     uuid primary key references public.profiles(id) on delete cascade,
  added_by    uuid references public.profiles(id) on delete set null,  -- 추가한 관리자 (첫 관리자는 비어 있음)
  created_at  timestamptz not null default now()
);

alter table public.admins enable row level security;

-- 조회: 본인이 관리자인지만 확인할 수 있다 (다른 관리자 목록은 안 보임)
drop policy if exists "admins_select_own" on public.admins;
create policy "admins_select_own" on public.admins for select to authenticated using (user_id = auth.uid());

-- 쓰기 정책 없음 + 권한도 회수 (이중으로 막기)
revoke all on public.admins from anon, authenticated;
grant select on public.admins to authenticated;
grant all on public.admins to service_role;
