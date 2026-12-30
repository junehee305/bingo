-- 오늘의 질문 (담당: 하연) — 2026-12-31
-- 홈 "오늘의 질문" 탭: 매일(한국 시간 자정) 질문 하나 + 댓글 · 답글 · 좋아요 · 스포일러 · 답글 알림. 7일만 보관
-- 1) 새 테이블 daily_questions: 날짜마다 질문 하나. 만들기 · 지우기는 서버(서비스 키)만 한다 (app/question/daily.ts)
-- 2) 새 테이블 daily_question_comments: 질문에 단 댓글 · 답글 (게시판 comments와 같은 구조)
-- 3) 새 테이블 daily_question_comment_likes: 질문 댓글 좋아요 (comment_likes와 같은 구조)
-- 4) 함수 delete_question_comment: 질문 댓글 삭제 (delete_comment와 같은 규칙)
-- 5) 답글 알림: notifications.question_id 칸 추가 + 알림 종류에 'question_reply' 추가 + 트리거
-- 칸 이름 변경 · 삭제, 테이블 삭제, 기존 RLS 정책 변경 없음.
-- ▶ 코드를 main에 합치기 전에 Supabase 대시보드 > SQL Editor에서 이 파일 전체를 한 번 실행한다. (여러 번 실행해도 안전)
--
-- ⚠️ 알림 종류 제약(notifications.type)을 바꾼다. 되돌릴 때는 아래 원래 제약으로 다시 만든다.
--   원래 제약: notifications_type_check check (type in ('comment', 'favorite_post', 'match', 'chat', 'reply'))

-- =========================================================
-- 1. 질문
-- =========================================================
create table if not exists public.daily_questions (
  id             uuid primary key default gen_random_uuid(),
  question_date  date not null unique,                                       -- 한국 시간 날짜 (하루에 한 줄만)
  question       text not null check (char_length(question) between 1 and 100),
  created_at     timestamptz not null default now()
);

alter table public.daily_questions enable row level security;

-- 조회: 누구나 (홈은 로그인 없이도 보인다). 만들기 · 수정 · 삭제 정책은 만들지 않는다 = 서비스 키만 가능
drop policy if exists "daily_questions_select" on public.daily_questions;
create policy "daily_questions_select" on public.daily_questions
  for select to anon, authenticated using (true);

-- =========================================================
-- 2. 질문 댓글
-- =========================================================
-- 질문이 지워지면(7일 지남) 댓글도 같이 지워진다. 답글은 같은 질문 안의 댓글에만 달린다 (comments와 같은 방식)
create table if not exists public.daily_question_comments (
  id           uuid primary key default gen_random_uuid(),
  question_id  uuid not null references public.daily_questions(id) on delete cascade,
  author_id    uuid not null references public.profiles(id) on delete cascade,
  content      text not null check (char_length(content) between 1 and 1000),
  has_spoiler  boolean not null default false,
  parent_id    uuid,                                                          -- 답글이면 원댓글 id
  deleted_at   timestamptz,                                                   -- 답글이 남은 채 지운 댓글
  created_at   timestamptz not null default now(),
  unique (id, question_id),
  foreign key (parent_id, question_id) references public.daily_question_comments (id, question_id) on delete cascade
);

create index if not exists daily_question_comments_question_idx on public.daily_question_comments (question_id, created_at);
create index if not exists daily_question_comments_parent_idx on public.daily_question_comments (parent_id, created_at);

alter table public.daily_question_comments enable row level security;

drop policy if exists "daily_question_comments_select" on public.daily_question_comments;
create policy "daily_question_comments_select" on public.daily_question_comments
  for select to anon, authenticated using (true);

drop policy if exists "daily_question_comments_insert_own" on public.daily_question_comments;
create policy "daily_question_comments_insert_own" on public.daily_question_comments
  for insert to authenticated with check (author_id = auth.uid());

drop policy if exists "daily_question_comments_delete_own" on public.daily_question_comments;
create policy "daily_question_comments_delete_own" on public.daily_question_comments
  for delete to authenticated using (author_id = auth.uid());

-- =========================================================
-- 3. 질문 댓글 좋아요
-- =========================================================
-- 기본 키를 따로 둔 이유는 comment_likes와 같다 (20261212_namgil_likes_follows_fix_embed.sql 참고)
create table if not exists public.daily_question_comment_likes (
  id          uuid primary key default gen_random_uuid(),
  comment_id  uuid not null references public.daily_question_comments(id) on delete cascade,
  user_id     uuid not null references public.profiles(id) on delete cascade,
  created_at  timestamptz not null default now(),
  unique (comment_id, user_id)
);

alter table public.daily_question_comment_likes enable row level security;

drop policy if exists "daily_question_comment_likes_select" on public.daily_question_comment_likes;
create policy "daily_question_comment_likes_select" on public.daily_question_comment_likes
  for select to anon, authenticated using (true);

drop policy if exists "daily_question_comment_likes_insert_own" on public.daily_question_comment_likes;
create policy "daily_question_comment_likes_insert_own" on public.daily_question_comment_likes
  for insert to authenticated with check (user_id = auth.uid());

drop policy if exists "daily_question_comment_likes_delete_own" on public.daily_question_comment_likes;
create policy "daily_question_comment_likes_delete_own" on public.daily_question_comment_likes
  for delete to authenticated using (user_id = auth.uid());

-- =========================================================
-- 4. 질문 댓글 삭제 함수 (delete_comment와 같은 규칙)
-- =========================================================
-- 본인 댓글만. 답글이 있으면 내용만 지우고 "삭제된 댓글"로, 없으면 완전히 삭제.
-- 답글을 지워서 "삭제된 댓글"의 답글이 하나도 안 남으면 그 줄도 삭제
create or replace function public.delete_question_comment(target_id uuid)
returns boolean
language plpgsql security definer set search_path = public
as $$
declare
  t_author uuid;
  t_parent uuid;
begin
  select author_id, parent_id into t_author, t_parent
  from public.daily_question_comments
  where id = target_id and deleted_at is null;

  if not found or t_author is distinct from auth.uid() then
    return false;
  end if;

  if exists (select 1 from public.daily_question_comments where parent_id = target_id) then
    update public.daily_question_comments
    set content = '삭제된 댓글이에요', has_spoiler = false, deleted_at = now()
    where id = target_id;
  else
    delete from public.daily_question_comments where id = target_id;
    if t_parent is not null then
      delete from public.daily_question_comments c
      where c.id = t_parent
        and c.deleted_at is not null
        and not exists (select 1 from public.daily_question_comments r where r.parent_id = c.id);
    end if;
  end if;
  return true;
end;
$$;

revoke all on function public.delete_question_comment(uuid) from public, anon;
grant execute on function public.delete_question_comment(uuid) to authenticated;

-- =========================================================
-- 5. 답글 알림
-- =========================================================
-- 어느 질문의 댓글인지 (알림을 누르면 그 질문으로). 질문이 지워지면 알림도 같이 지워진다
alter table public.notifications
  add column if not exists question_id uuid references public.daily_questions(id) on delete cascade;

-- 알림 종류에 'question_reply'(오늘의 질문 내 댓글에 답글) 추가: 지금 제약을 찾아 지우고 6가지로 다시 만든다
do $$
declare
  old_name text;
begin
  select conname into old_name
  from pg_constraint
  where conrelid = 'public.notifications'::regclass and contype = 'c'
    and pg_get_constraintdef(oid) like '%favorite_post%' and pg_get_constraintdef(oid) not like '%question_reply%';
  if old_name is not null then
    execute format('alter table public.notifications drop constraint %I', old_name);
    alter table public.notifications add constraint notifications_type_check
      check (type in ('comment', 'favorite_post', 'match', 'chat', 'reply', 'question_reply'));
  end if;
end $$;

-- 답글이면 원댓글 쓴 사람에게 (본인 답글 · 차단한 사람 · 지워진 원댓글은 제외)
create or replace function public.notify_on_question_comment()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  parent_author uuid;
begin
  if new.parent_id is null then
    return new;
  end if;
  select author_id into parent_author
  from public.daily_question_comments where id = new.parent_id and deleted_at is null;
  if parent_author is not null
     and parent_author <> new.author_id
     and not public.notify_is_blocked(parent_author, new.author_id) then
    insert into public.notifications (user_id, type, actor_id, question_id)
    values (parent_author, 'question_reply', new.author_id, new.question_id);
  end if;
  return new;
end;
$$;

drop trigger if exists notify_on_question_comment on public.daily_question_comments;
create trigger notify_on_question_comment after insert on public.daily_question_comments
  for each row execute function public.notify_on_question_comment();

-- 확인: 세 줄이 나오고 모두 rls_on = true 이면 성공 (policies: 질문 1, 댓글 3, 좋아요 3)
select c.relname as table_name, c.relrowsecurity as rls_on,
  (select count(*) from pg_policies p where p.schemaname = 'public' and p.tablename = c.relname) as policies
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relname in ('daily_questions', 'daily_question_comments', 'daily_question_comment_likes');
