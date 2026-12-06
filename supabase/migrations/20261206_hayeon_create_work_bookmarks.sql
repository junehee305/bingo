-- 작품 즐겨찾기 · 상단 고정 (담당: 하연) — 2026-12-06
-- 게시판(/board) 작품 그리드의 ⋮ 메뉴에서 쓴다. 사람마다 작품마다 한 줄.
--   is_favorite: 즐겨찾기 (정렬 메뉴 "즐겨찾기한 작품만"에 쓰임)
--   is_pinned:   상단 고정 (그리드 맨 위에 보임, 나중에 고정한 작품이 더 위)
-- Supabase 대시보드 > SQL Editor에서 이 파일 전체를 한 번 실행한다. (여러 번 실행해도 안전)

create table if not exists public.work_bookmarks (
  user_id      uuid not null references public.profiles(id) on delete cascade,
  work_id      uuid not null references public.works(id) on delete cascade,
  is_favorite  boolean not null default false,
  is_pinned    boolean not null default false,
  pinned_at    timestamptz,                         -- 고정한 시각 (고정 작품끼리 순서)
  created_at   timestamptz not null default now(),
  primary key (user_id, work_id)                    -- 같은 작품 중복 방지
);

alter table public.work_bookmarks enable row level security;

-- 로그인 사용자는 조회 가능
drop policy if exists "work_bookmarks_select" on public.work_bookmarks;
create policy "work_bookmarks_select" on public.work_bookmarks
  for select to authenticated using (true);

-- 생성 · 수정 · 삭제는 본인 데이터만
drop policy if exists "work_bookmarks_insert_own" on public.work_bookmarks;
create policy "work_bookmarks_insert_own" on public.work_bookmarks
  for insert to authenticated with check (user_id = auth.uid());

drop policy if exists "work_bookmarks_update_own" on public.work_bookmarks;
create policy "work_bookmarks_update_own" on public.work_bookmarks
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "work_bookmarks_delete_own" on public.work_bookmarks;
create policy "work_bookmarks_delete_own" on public.work_bookmarks
  for delete to authenticated using (user_id = auth.uid());
