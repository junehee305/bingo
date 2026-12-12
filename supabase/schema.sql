-- =========================================================
-- BINGO (5팀) Supabase DB 스키마 v0.2 (12/1 MVP 범위 반영)
-- Supabase 대시보드 > SQL Editor 에 통째로 붙여넣고 Run
-- =========================================================

-- ---------------------------------------------------------
-- 1. profiles : 사용자 정보 (로그인 계정 auth.users 와 1:1)
-- ---------------------------------------------------------
create table public.profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  nickname    text unique,
  bio         text,
  avatar_url  text,
  preference  text,                              -- 나의 취향 소개글 (온보딩 선택 입력)
  openchat_url text,                             -- 카카오 오픈채팅 링크 (대화하기 버튼)
  onboarded   boolean not null default false,   -- 온보딩(본 작품 입력) 완료 여부
  last_seen_at timestamptz,                      -- 마지막 접속 시각 (1시간에 한 번 갱신, 매칭에서 최근 5일 접속자 우선)
  created_at  timestamptz not null default now()
);

-- 구글 로그인으로 처음 가입하면 profiles 행을 자동 생성
create function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  -- nickname은 비워 두고 온보딩에서 정한다 (구글 이름이 겹치면 unique 충돌로 가입이 실패해서)
  -- (migrations/20261209_junehee_google_signup_nickname.sql)
  -- avatar_url도 비워 둔다: 구글 사진 대신 기본 아이콘, 프사는 프로필에서 작품 표지로 고른다
  -- (migrations/20261212_junehee_no_google_avatar.sql)
  insert into public.profiles (id)
  values (new.id);
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------
-- 2. works : 작품 (카카오·TMDB 검색으로 고를 때 저장)
-- ---------------------------------------------------------
create table public.works (
  id          uuid primary key default gen_random_uuid(),
  title       text not null,
  creator     text,                                   -- 저자 / 감독
  type        text not null default 'book'
              check (type in ('book', 'movie', 'drama', 'musical', 'etc')),
  cover_url   text,
  source      text check (source in ('kakao', 'tmdb', 'manual')),  -- 어느 검색 API에서 왔는지
  external_id text,                                                -- 그 API에서의 고유 번호 (ISBN, TMDB id)
  created_at  timestamptz not null default now(),
  unique (source, external_id)                                     -- 같은 작품 중복 저장 방지
);

-- ---------------------------------------------------------
-- 3. user_works : 누가 어떤 작품을 봤는지 (온보딩, 프로필, 매칭)
-- ---------------------------------------------------------
create table public.user_works (
  user_id     uuid not null references public.profiles(id) on delete cascade,
  work_id     uuid not null references public.works(id) on delete cascade,
  rating      smallint check (rating between 1 and 5),  -- 좋았다(5) ~ 별로(1): '다른 관점' 매칭에 사용
  created_at  timestamptz not null default now(),
  primary key (user_id, work_id)                         -- 같은 작품 중복 등록 방지
);

-- ---------------------------------------------------------
-- 4. posts : 감상 글 (최신순 게시판 + 작품별 게시판 + 내 프로필 글 모두 이 테이블 하나)
-- ---------------------------------------------------------
create table public.posts (
  id           uuid primary key default gen_random_uuid(),
  author_id    uuid not null references public.profiles(id) on delete cascade,
  work_id      uuid references public.works(id) on delete set null,  -- 작품 없는 짧은 글도 허용
  content      text not null check (char_length(content) between 1 and 2000),
  has_spoiler  boolean not null default false,   -- (부가) AI 스포 딱지
  created_at   timestamptz not null default now()
);

create index posts_work_id_idx   on public.posts (work_id, created_at desc);
create index posts_author_id_idx on public.posts (author_id, created_at desc);

-- ---------------------------------------------------------
-- 5. comments : 댓글
-- ---------------------------------------------------------
create table public.comments (
  id          uuid primary key default gen_random_uuid(),
  post_id     uuid not null references public.posts(id) on delete cascade,
  author_id   uuid not null references public.profiles(id) on delete cascade,
  content     text not null check (char_length(content) between 1 and 1000),
  created_at  timestamptz not null default now()
);

create index comments_post_id_idx on public.comments (post_id, created_at);

-- ---------------------------------------------------------
-- 6. matches : AI 매칭 결과 (확장 기능: 오늘의 매칭)
-- ---------------------------------------------------------
create table public.matches (
  id          uuid primary key default gen_random_uuid(),
  user_a      uuid not null references public.profiles(id) on delete cascade,
  user_b      uuid not null references public.profiles(id) on delete cascade,
  work_id     uuid references public.works(id) on delete set null,  -- 어떤 작품 때문에 연결됐는지
  match_type  text not null default 'direct'
              check (match_type in ('common', 'different', 'taste', 'random', 'direct')),
              -- common: 같은 평가 / different: 다른 평가 / taste: 비슷한 취향 (work_id 없음) / random: 겹치는 게 없어서 이어 준 매칭 (work_id 없음) / direct: 프로필 눌러 대화 신청
              -- 화면에는 종류를 보여 주지 않는다 (반응 분석용으로만 저장)
  ai_summary  text,                                 -- AI가 만든 대화거리 (두 분은 ~)
  created_at  timestamptz not null default now(),
  check (user_a <> user_b)
);

create index matches_user_a_idx on public.matches (user_a);
create index matches_user_b_idx on public.matches (user_b);

-- ---------------------------------------------------------
-- 7. messages : 채팅 메시지 (MVP 미사용 · 앱 내 채팅 만들 때)
-- ---------------------------------------------------------
create table public.messages (
  id          uuid primary key default gen_random_uuid(),
  match_id    uuid not null references public.matches(id) on delete cascade,
  sender_id   uuid not null references public.profiles(id) on delete cascade,
  content     text not null check (char_length(content) between 1 and 2000),
  created_at  timestamptz not null default now()
);

create index messages_match_id_idx on public.messages (match_id, created_at);

-- 채팅 실시간 수신 켜기
alter publication supabase_realtime add table public.messages;

-- ---------------------------------------------------------
-- 8. events : 사용자 행동 로그 (MVP 미사용 · Wave 5 이벤트 트래킹)
-- ---------------------------------------------------------
create table public.events (
  id          bigint generated always as identity primary key,
  user_id     uuid references public.profiles(id) on delete set null,
  name        text not null,          -- 예: 'post_created', 'other_opinion_viewed', 'match_started'
  properties  jsonb not null default '{}'::jsonb,
  created_at  timestamptz not null default now()
);

create index events_name_idx on public.events (name, created_at);


-- =========================================================
-- RLS (행 단위 보안): "누가 무엇을 읽고/쓸 수 있나"
-- =========================================================
alter table public.profiles   enable row level security;
alter table public.works      enable row level security;
alter table public.user_works enable row level security;
alter table public.posts      enable row level security;
alter table public.comments   enable row level security;
alter table public.matches    enable row level security;
alter table public.messages   enable row level security;
alter table public.events     enable row level security;

-- profiles: 로그인한 사람은 모두 조회, 수정은 본인만
create policy "profiles_select" on public.profiles for select to authenticated using (true);
create policy "profiles_update_own" on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

-- works: 모두 조회, 추가는 로그인 사용자 (온보딩에서 없는 작품 추가 가능)
create policy "works_select" on public.works for select to authenticated using (true);
create policy "works_insert" on public.works for insert to authenticated with check (true);

-- user_works: 모두 조회(프로필·매칭용), 추가/수정/삭제는 본인 것만
create policy "user_works_select" on public.user_works for select to authenticated using (true);
create policy "user_works_insert_own" on public.user_works for insert to authenticated with check (user_id = auth.uid());
create policy "user_works_update_own" on public.user_works for update to authenticated using (user_id = auth.uid());
create policy "user_works_delete_own" on public.user_works for delete to authenticated using (user_id = auth.uid());

-- posts: 모두 조회, 작성/수정/삭제는 본인만
create policy "posts_select" on public.posts for select to authenticated using (true);
create policy "posts_insert_own" on public.posts for insert to authenticated with check (author_id = auth.uid());
create policy "posts_update_own" on public.posts for update to authenticated using (author_id = auth.uid());
create policy "posts_delete_own" on public.posts for delete to authenticated using (author_id = auth.uid());

-- comments: 모두 조회, 작성/삭제는 본인만
create policy "comments_select" on public.comments for select to authenticated using (true);
create policy "comments_insert_own" on public.comments for insert to authenticated with check (author_id = auth.uid());
create policy "comments_delete_own" on public.comments for delete to authenticated using (author_id = auth.uid());

-- matches: 대화 당사자만 조회, 본인이 포함된 대화방만 생성
create policy "matches_select_participant" on public.matches for select to authenticated
  using (auth.uid() in (user_a, user_b));
create policy "matches_insert_participant" on public.matches for insert to authenticated
  with check (auth.uid() in (user_a, user_b));

-- messages: 해당 대화방 당사자만 조회/전송
create policy "messages_select_participant" on public.messages for select to authenticated
  using (exists (
    select 1 from public.matches m
    where m.id = match_id and auth.uid() in (m.user_a, m.user_b)
  ));
create policy "messages_insert_participant" on public.messages for insert to authenticated
  with check (
    sender_id = auth.uid()
    and exists (
      select 1 from public.matches m
      where m.id = match_id and auth.uid() in (m.user_a, m.user_b)
    )
  );

-- events: 본인 로그만 기록 가능, 조회는 대시보드(관리자)에서만
create policy "events_insert_own" on public.events for insert to authenticated
  with check (user_id = auth.uid());

-- ---------------------------------------------------------
-- 9. taste_profiles : AI가 정리한 취향 카드 (비슷한 취향 매칭용)
--    추가: migrations/20261205_junehee_taste_match.sql
-- ---------------------------------------------------------
create table public.taste_profiles (
  user_id      uuid primary key references public.profiles(id) on delete cascade,
  tags         text[] not null default '{}',   -- 취향 태그 (lib/match/taste.ts의 TASTE_TAGS 중에서)
  summary      text,                            -- 취향 한 줄 요약
  source_hash  text,                            -- 재료가 바뀌었을 때만 다시 만들려고 저장하는 지문
  updated_at   timestamptz not null default now()
);
alter table public.taste_profiles enable row level security;
create policy "taste_profiles_select" on public.taste_profiles for select to authenticated using (true);
create policy "taste_profiles_insert_own" on public.taste_profiles for insert to authenticated with check (auth.uid() = user_id);
create policy "taste_profiles_update_own" on public.taste_profiles for update to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "taste_profiles_delete_own" on public.taste_profiles for delete to authenticated using (auth.uid() = user_id);

-- ---------------------------------------------------------
-- 10. admins : 관리자 목록 (/admin 화면을 볼 수 있는 사람)
--     추가: migrations/20261210_junehee_admins.sql
--     쓰기 정책을 일부러 두지 않는다: 넣으면 누구나 자신을 관리자로 추가할 수 있다. 서버(서비스 키)만 쓴다
-- ---------------------------------------------------------
create table public.admins (
  user_id     uuid primary key references public.profiles(id) on delete cascade,
  added_by    uuid references public.profiles(id) on delete set null,  -- 추가한 관리자
  created_at  timestamptz not null default now()
);
alter table public.admins enable row level security;
create policy "admins_select_own" on public.admins for select to authenticated using (user_id = auth.uid());
revoke all on public.admins from anon, authenticated;
grant select on public.admins to authenticated;
grant all on public.admins to service_role;
