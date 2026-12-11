-- 알림 (담당: 하연) — 2026-12-11
-- 1) 새 테이블 notifications: 앱 안 알림 (댓글 · 즐겨찾기한 작품의 새 글 · 오늘의 매칭 · 첫 채팅)
--    알림은 아래 DB 자동 규칙(트리거)만 만든다 → 생성 정책이 없어서 사용자가 남에게 가짜 알림을 만들 수 없다.
--    하루 1번 메일(lib/notifications/digest.ts)은 서비스 키로 읽지 않은 알림을 모아 보내고 emailed_at을 채운다.
-- 2) 새 테이블 chat_reads: 대화방마다 내가 마지막으로 읽은 시각 → 채팅 안 읽은 수
-- 3) 함수 my_unread_chat_counts(): 내 대화방별 안 읽은 메시지 수
-- 칸 이름 변경 · 삭제, 테이블 삭제, 기존 RLS 변경 없음.
-- Supabase 대시보드 > SQL Editor에서 이 파일 전체를 한 번 실행한다. (여러 번 실행해도 안전)

-- =========================================================
-- 1. notifications
-- =========================================================
create table if not exists public.notifications (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.profiles(id) on delete cascade,   -- 받는 사람
  type        text not null check (type in ('comment', 'favorite_post', 'match', 'chat')),
              -- comment: 내 글에 댓글 / favorite_post: 즐겨찾기한 작품에 새 글 / match: 오늘의 매칭 / chat: 대화방 첫 메시지
  actor_id    uuid references public.profiles(id) on delete cascade,            -- 알림을 만든 사람 (댓글 쓴 사람, 매칭 상대 등)
  post_id     uuid references public.posts(id) on delete cascade,
  match_id    uuid references public.matches(id) on delete cascade,
  read_at     timestamptz,                                                       -- 읽은 시각 (안 읽었으면 비어 있음)
  emailed_at  timestamptz,                                                       -- 메일로 알린 시각 (같은 알림은 메일 한 번만)
  created_at  timestamptz not null default now()
);

create index if not exists notifications_user_idx on public.notifications (user_id, created_at desc);

alter table public.notifications enable row level security;

-- 조회 · 수정(읽음 표시) · 삭제는 받는 본인만. 생성 정책은 만들지 않는다 (아래 트리거만 만든다)
drop policy if exists "notifications_select_own" on public.notifications;
create policy "notifications_select_own" on public.notifications
  for select to authenticated using (user_id = auth.uid());

drop policy if exists "notifications_update_own" on public.notifications;
create policy "notifications_update_own" on public.notifications
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "notifications_delete_own" on public.notifications;
create policy "notifications_delete_own" on public.notifications
  for delete to authenticated using (user_id = auth.uid());

-- 받는 사람이 보낸 사람을 지금 차단 중인지 (차단 중이면 알림을 만들지 않는다)
create or replace function public.notify_is_blocked(receiver uuid, sender uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.user_blocks
    where blocker_id = receiver and blocked_id = sender and unblocked_at is null
  );
$$;

-- 1-1. 새 댓글 → 글 작성자에게 (내 글에 내가 단 댓글은 제외)
create or replace function public.notify_on_comment()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  post_author uuid;
begin
  select author_id into post_author from public.posts where id = new.post_id;
  if post_author is not null
     and post_author <> new.author_id
     and not public.notify_is_blocked(post_author, new.author_id) then
    insert into public.notifications (user_id, type, actor_id, post_id)
    values (post_author, 'comment', new.author_id, new.post_id);
  end if;
  return new;
end;
$$;

drop trigger if exists notify_on_comment on public.comments;
create trigger notify_on_comment after insert on public.comments
  for each row execute function public.notify_on_comment();

-- 1-2. 새 글 → 그 작품을 즐겨찾기한 사람들에게 (글쓴이 본인 제외)
create or replace function public.notify_on_post()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  if new.work_id is not null then
    insert into public.notifications (user_id, type, actor_id, post_id)
    select b.user_id, 'favorite_post', new.author_id, new.id
    from public.work_bookmarks b
    where b.work_id = new.work_id
      and b.is_favorite
      and b.user_id <> new.author_id
      and not public.notify_is_blocked(b.user_id, new.author_id);
  end if;
  return new;
end;
$$;

drop trigger if exists notify_on_post on public.posts;
create trigger notify_on_post after insert on public.posts
  for each row execute function public.notify_on_post();

-- 1-3. 새 AI 매칭 → 두 사람 각각에게 (프로필에서 대화 신청한 direct는 제외)
create or replace function public.notify_on_match()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  if new.match_type <> 'direct' then
    insert into public.notifications (user_id, type, actor_id, match_id)
    values (new.user_a, 'match', new.user_b, new.id),
           (new.user_b, 'match', new.user_a, new.id);
  end if;
  return new;
end;
$$;

drop trigger if exists notify_on_match on public.matches;
create trigger notify_on_match after insert on public.matches
  for each row execute function public.notify_on_match();

-- 1-4. 새 메시지 → 그 대화방의 첫 메시지일 때만 상대에게
create or replace function public.notify_on_message()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  receiver uuid;
begin
  if exists (select 1 from public.messages where match_id = new.match_id and id <> new.id) then
    return new;  -- 첫 메시지가 아니면 알림 없음
  end if;
  select case when user_a = new.sender_id then user_b else user_a end
    into receiver
    from public.matches where id = new.match_id;
  if receiver is not null and not public.notify_is_blocked(receiver, new.sender_id) then
    insert into public.notifications (user_id, type, actor_id, match_id)
    values (receiver, 'chat', new.sender_id, new.match_id);
  end if;
  return new;
end;
$$;

drop trigger if exists notify_on_message on public.messages;
create trigger notify_on_message after insert on public.messages
  for each row execute function public.notify_on_message();

-- =========================================================
-- 2. chat_reads: 대화방마다 내가 마지막으로 읽은 시각
-- =========================================================
create table if not exists public.chat_reads (
  user_id       uuid not null references public.profiles(id) on delete cascade,
  match_id      uuid not null references public.matches(id) on delete cascade,
  last_read_at  timestamptz not null default now(),
  primary key (user_id, match_id)
);

alter table public.chat_reads enable row level security;

-- 조회 · 생성 · 수정 · 삭제 모두 본인만
drop policy if exists "chat_reads_select_own" on public.chat_reads;
create policy "chat_reads_select_own" on public.chat_reads
  for select to authenticated using (user_id = auth.uid());

drop policy if exists "chat_reads_insert_own" on public.chat_reads;
create policy "chat_reads_insert_own" on public.chat_reads
  for insert to authenticated with check (user_id = auth.uid());

drop policy if exists "chat_reads_update_own" on public.chat_reads;
create policy "chat_reads_update_own" on public.chat_reads
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "chat_reads_delete_own" on public.chat_reads;
create policy "chat_reads_delete_own" on public.chat_reads
  for delete to authenticated using (user_id = auth.uid());

-- 지금까지 있던 대화는 모두 읽은 것으로 시작 (처음 켜자마자 예전 메시지가 전부 "안 읽음"으로 뜨지 않게)
insert into public.chat_reads (user_id, match_id, last_read_at)
select user_a, id, now() from public.matches
union all
select user_b, id, now() from public.matches
on conflict (user_id, match_id) do nothing;

-- =========================================================
-- 3. 내 대화방별 안 읽은 메시지 수 (내 권한 그대로 실행 → messages 보안 규칙이 그대로 적용된다)
-- =========================================================
create or replace function public.my_unread_chat_counts()
returns table (match_id uuid, unread integer)
language sql stable security invoker set search_path = public
as $$
  select m.match_id, count(*)::integer
  from public.messages m
  join public.matches mt on mt.id = m.match_id
  left join public.chat_reads r on r.match_id = m.match_id and r.user_id = auth.uid()
  where auth.uid() in (mt.user_a, mt.user_b)
    and m.sender_id <> auth.uid()
    and (r.last_read_at is null or m.created_at > r.last_read_at)
  group by m.match_id;
$$;
