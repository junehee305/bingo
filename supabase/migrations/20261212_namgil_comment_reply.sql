-- 대댓글 + 답글 알림 + "삭제된 댓글" (담당: 남길) — 2026-12-12
-- 1) comments.parent_id: 답글이면 어느 댓글에 단 답글인지 (일반 댓글은 비어 있음)
--    - 답글은 한 단계만: 답글에 다시 답글을 달면 맨 위 댓글에 붙인다 (앱 코드 app/board/actions.ts에서 맞춤)
--    - 답글은 같은 글 안의 댓글에만 달린다: (parent_id, post_id)가 같은 글의 댓글 (id, post_id)를 가리킨다
-- 2) comments.deleted_at: 답글이 달린 댓글을 지우면 줄은 남기고 내용만 지운 뒤 이 칸을 채운다 → 화면에 "삭제된 댓글이에요"
--    - 댓글 삭제는 함수 delete_comment(댓글 id) 하나로 한다: 답글 있음 → 내용 지우기 / 답글 없음 → 완전히 삭제
--    - 지워진 댓글의 마지막 답글까지 지워지면 지워진 댓글 줄도 완전히 삭제 (빈 "삭제된 댓글"이 남지 않게)
-- 3) 답글 알림: 원댓글 쓴 사람에게 'reply' 알림 (notifications.type 제약에 'reply' 추가, notify_on_comment 함수 변경)
-- 칸 이름 변경 · 삭제, 테이블 삭제 없음. 기존 댓글 보안 규칙(RLS 정책)도 그대로 (조회 · 작성 · 본인 삭제).
-- Supabase 대시보드 > SQL Editor에서 이 파일 전체를 한 번 실행한다. (여러 번 실행해도 안전)
--
-- ⚠️ 하연이 만든 알림(20261211_hayeon_notifications.sql)의 제약 · 함수를 바꾼다. 되돌릴 때는 아래 원래 내용으로 다시 만든다.
--   원래 제약: notifications.type check (type in ('comment', 'favorite_post', 'match', 'chat'))
--   원래 함수 notify_on_comment 본문:
--     declare post_author uuid;
--     begin
--       select author_id into post_author from public.posts where id = new.post_id;
--       if post_author is not null
--          and post_author <> new.author_id
--          and not public.notify_is_blocked(post_author, new.author_id) then
--         insert into public.notifications (user_id, type, actor_id, post_id)
--         values (post_author, 'comment', new.author_id, new.post_id);
--       end if;
--       return new;
--     end;

-- =========================================================
-- 1. 답글 칸 (parent_id)
-- =========================================================
alter table public.comments add column if not exists parent_id uuid;

-- "같은 글의 댓글"을 가리키는 외래 키. (id, post_id) 묶음을 가리키려면 그 묶음에 unique가 필요하다
-- (id가 이미 기본 키라 항상 겹치지 않는다). parent_id가 비어 있으면(일반 댓글) 검사하지 않는다
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'comments_id_post_id_key') then
    alter table public.comments add constraint comments_id_post_id_key unique (id, post_id);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'comments_parent_fkey') then
    alter table public.comments add constraint comments_parent_fkey
      foreign key (parent_id, post_id) references public.comments (id, post_id) on delete cascade;
  end if;
end $$;

create index if not exists comments_parent_id_idx on public.comments (parent_id, created_at);

-- =========================================================
-- 2. "삭제된 댓글" (deleted_at) + 댓글 삭제 함수
-- =========================================================
alter table public.comments add column if not exists deleted_at timestamptz;

-- 댓글 삭제: 본인 댓글만. 답글이 있으면 내용만 지우고 표시, 없으면 완전히 삭제.
-- 답글을 지워서 "삭제된 댓글"의 답글이 하나도 안 남으면 그 줄도 완전히 삭제.
-- security definer: 남의 답글이 달린 줄을 정리해야 해서 관리자 권한으로 실행하지만, 맨 처음에 본인 댓글인지 확인한다
create or replace function public.delete_comment(target_id uuid)
returns boolean   -- 지웠으면 true (내 댓글이 아니거나 없는 댓글이면 false)
language plpgsql security definer set search_path = public
as $$
declare
  t_author uuid;
  t_parent uuid;
begin
  select author_id, parent_id into t_author, t_parent
  from public.comments
  where id = target_id and deleted_at is null;
  if not found or t_author is distinct from auth.uid() then
    return false;
  end if;

  if exists (select 1 from public.comments where parent_id = target_id) then
    -- 답글이 있는 댓글: 내용을 지우고 "삭제됨" 표시 (content는 1자 이상이어야 해서 안내 문구로 바꾼다)
    update public.comments
    set content = '삭제된 댓글이에요', has_spoiler = false, deleted_at = now()
    where id = target_id;
  else
    delete from public.comments where id = target_id;
    -- 지운 것이 답글이고, 원댓글이 "삭제된 댓글"인데 답글이 더 없으면 원댓글 줄도 삭제
    if t_parent is not null then
      delete from public.comments c
      where c.id = t_parent
        and c.deleted_at is not null
        and not exists (select 1 from public.comments r where r.parent_id = c.id);
    end if;
  end if;
  return true;
end;
$$;

revoke all on function public.delete_comment(uuid) from public, anon;
grant execute on function public.delete_comment(uuid) to authenticated;

-- =========================================================
-- 3. 답글 알림
-- =========================================================
-- 알림 종류에 'reply'(내 댓글에 답글) 추가: 원래 check 제약을 찾아 지우고 5가지로 다시 만든다
do $$
declare
  old_name text;
begin
  select conname into old_name
  from pg_constraint
  where conrelid = 'public.notifications'::regclass and contype = 'c'
    and pg_get_constraintdef(oid) like '%favorite_post%' and pg_get_constraintdef(oid) not like '%reply%';
  if old_name is not null then
    execute format('alter table public.notifications drop constraint %I', old_name);
    alter table public.notifications add constraint notifications_type_check
      check (type in ('comment', 'favorite_post', 'match', 'chat', 'reply'));
  end if;
end $$;

-- 댓글 알림 함수 변경:
-- - 답글이면 원댓글 쓴 사람에게 'reply' (본인 답글 · 차단한 사람 · 지워진 원댓글은 제외)
-- - 글쓴이에게 'comment'는 그대로. 단 원댓글 쓴 사람이 글쓴이면 'reply' 하나만 (같은 일로 두 개 가지 않게)
create or replace function public.notify_on_comment()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  post_author uuid;
  parent_author uuid;
begin
  select author_id into post_author from public.posts where id = new.post_id;

  if new.parent_id is not null then
    select author_id into parent_author
    from public.comments where id = new.parent_id and deleted_at is null;
    if parent_author is not null
       and parent_author <> new.author_id
       and not public.notify_is_blocked(parent_author, new.author_id) then
      insert into public.notifications (user_id, type, actor_id, post_id)
      values (parent_author, 'reply', new.author_id, new.post_id);
    end if;
  end if;

  if post_author is not null
     and post_author <> new.author_id
     and post_author is distinct from parent_author
     and not public.notify_is_blocked(post_author, new.author_id) then
    insert into public.notifications (user_id, type, actor_id, post_id)
    values (post_author, 'comment', new.author_id, new.post_id);
  end if;
  return new;
end;
$$;
-- (트리거 notify_on_comment는 이미 이 함수를 부르고 있어서 다시 만들 필요 없음)

-- Supabase(PostgREST)가 바뀐 구조를 바로 다시 읽게 한다
notify pgrst, 'reload schema';

-- 확인: 다섯 줄이 나오면 성공 (칸 2개, comments 제약 2개, notifications 알림 종류 제약 1개)
select 'column' as kind, column_name as name, data_type as definition
from information_schema.columns
where table_schema = 'public' and table_name = 'comments' and column_name in ('parent_id', 'deleted_at')
union all
select 'constraint', conname, pg_get_constraintdef(oid)
from pg_constraint
where (conrelid = 'public.comments'::regclass and conname in ('comments_id_post_id_key', 'comments_parent_fkey'))
   or (conrelid = 'public.notifications'::regclass and contype = 'c' and pg_get_constraintdef(oid) like '%reply%');
