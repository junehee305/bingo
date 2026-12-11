-- 댓글 스포일러 표시 (담당: 하연) — 2026-12-12
-- comments.has_spoiler: 댓글 쓴 사람이 체크한 "스포일러 포함". 다른 사람에게는 흐리게 가려지고 눌러야 보인다.
-- (게시글 posts.has_spoiler와 같은 방식)
-- 칸 추가만 한다. 칸 이름 변경 · 삭제, 테이블 삭제, RLS 변경 없음 (기존 댓글 규칙으로 충분).
-- Supabase 대시보드 > SQL Editor에서 이 파일 전체를 한 번 실행한다. (여러 번 실행해도 안전)

alter table public.comments add column if not exists has_spoiler boolean not null default false;
