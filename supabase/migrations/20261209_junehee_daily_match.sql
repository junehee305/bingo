-- 매일 오후 6시 매칭 (담당: 준희) — 2026-12-09
-- 1) matches.match_type에 'random'(겹치는 작품 · 취향이 없을 때 이어 준 매칭) 추가
-- 2) profiles.last_seen_at 칸 추가: 마지막 접속 시각. 최근 5일 안에 접속한 사람끼리 먼저 매칭한다 (lib/match/daily.ts)
--    로그인한 사람이 화면을 열면 1시간에 한 번 자기 행을 갱신한다 (lib/supabase/proxy.ts, 기존 profiles_update_own 정책으로 충분)
-- 칸 이름 변경 · 삭제, 테이블 삭제, RLS 변경 없음.
-- Supabase 대시보드 > SQL Editor에서 이 파일 전체를 한 번 실행한다. (여러 번 실행해도 안전)

-- 1. 매칭 종류: common 같은 평가 / different 다른 평가 / taste 비슷한 취향 / random 랜덤 / direct 프로필에서 대화
--    (원래 제약: check (match_type in ('common', 'different', 'taste', 'direct')))
alter table public.matches drop constraint if exists matches_match_type_check;
alter table public.matches add constraint matches_match_type_check
  check (match_type in ('common', 'different', 'taste', 'random', 'direct'));

-- 2. 마지막 접속 시각 (아직 안 들어온 사람은 비어 있음 → 5일 넘게 안 들어온 사람으로 친다)
alter table public.profiles add column if not exists last_seen_at timestamptz;
