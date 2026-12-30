-- 글쓰기 질문 (담당: 남길) — 2026-12-30
-- 칸 추가: posts.question — 글을 쓸 때 고른 질문 (안 골랐으면 비어 있음). 글 카드 · 글 상세의 본문 위에 보인다
--   질문 번호가 아니라 글자를 저장한다: 나중에 질문 목록을 바꿔도 이미 쓴 글의 질문은 그대로 남는다
-- 기존 글은 모두 비어 있는 채로 둔다. 보안 규칙(RLS) · 트리거 · 다른 칸은 바꾸지 않는다.
--   (posts의 기존 규칙이 그대로 적용된다: 조회는 누구나, 작성 · 수정 · 삭제는 본인 글만)
-- ▶ 실행 시점: 이 칸을 쓰는 코드를 main에 합치기 전. 먼저 합치면 홈 · 게시판 글이 안 불러와진다.
-- Supabase 대시보드 > SQL Editor에서 이 파일 전체를 한 번 실행한다. (여러 번 실행해도 안전)

alter table public.posts add column if not exists question text;

-- 길이 제한: 1-100자 (비어 있으면 검사하지 않는다)
do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'posts_question_length' and conrelid = 'public.posts'::regclass
  ) then
    alter table public.posts add constraint posts_question_length
      check (char_length(question) between 1 and 100);
  end if;
end $$;

-- Supabase(PostgREST)가 바뀐 구조를 바로 다시 읽게 한다
notify pgrst, 'reload schema';

-- 확인: 두 줄(column question / constraint posts_question_length)이 나오면 성공
select 'column' as kind, column_name::text as name, data_type::text as definition
from information_schema.columns
where table_schema = 'public' and table_name = 'posts' and column_name = 'question'
union all
select 'constraint', conname::text, pg_get_constraintdef(oid)
from pg_constraint
where conrelid = 'public.posts'::regclass and conname = 'posts_question_length';
