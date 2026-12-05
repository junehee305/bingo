-- =========================================================
-- seed 작품(manual)을 실제 카카오 · TMDB 작품으로 합치기 — 담당: 준희 (데이터 정리, 칸 · 테이블 변경 없음)
-- Supabase 대시보드 > SQL Editor 에 통째로 붙여넣고 Run. 한 번만 실행하면 된다. (다시 실행해도 바뀌는 것 없음)
--
-- 왜: seed.sql의 작품 10개가 source = 'manual', 표지 없음으로 들어가 있어서
--     작품 검색(WorkSearch)으로 고른 같은 작품과 따로 저장됐다. (예: 기생충이 두 개)
--
-- 하는 일 (seed 작품 하나마다):
--   A. 같은 작품이 이미 검색으로 저장돼 있으면 → 그 작품으로 합친다
--      - 평가(user_works) · 글(posts) · 매칭(matches)을 그 작품으로 옮긴다
--      - 같은 사람이 양쪽 다 평가했으면 검색 작품 쪽 평가를 남긴다
--      - 그다음 manual 작품을 지운다
--   B. 없으면 → manual 작품을 그 자리에서 실제 작품 정보(source · external_id · 표지)로 바꾼다 (id 그대로)
--   "같은 작품" 판단: (source, external_id)가 같거나, 책/영상 구분이 같고 제목이 같다
--                    (띄어쓰기 무시, 카카오의 "제목(양장본)" 같은 꼬리 허용)
-- =========================================================

begin;

create function pg_temp.norm(t text) returns text
language sql immutable as $$ select regexp_replace(lower(t), '\s', '', 'g') $$;

create temp table seed_fix (
  seed_id uuid, title text, creator text, type text, source text, external_id text, cover_url text
) on commit drop;

insert into seed_fix values
  ('a0000000-0000-4000-8000-000000000001', '데미안',        '헤르만 헤세',     'book',  'kakao', '9788937460449', 'https://search1.kakaocdn.net/thumb/R120x174.q85/?fname=http%3A%2F%2Ft1.daumcdn.net%2Flbook%2Fimage%2F540810%3Ftimestamp%3D20261203111034'),
  ('a0000000-0000-4000-8000-000000000002', '채식주의자',    '한강',            'book',  'kakao', '9788936434595', 'https://search1.kakaocdn.net/thumb/R120x174.q85/?fname=http%3A%2F%2Ft1.daumcdn.net%2Flbook%2Fimage%2F6042324%3Ftimestamp%3D20261117120606'),
  ('a0000000-0000-4000-8000-000000000003', '82년생 김지영', '조남주',          'book',  'kakao', '9788937473135', 'https://search1.kakaocdn.net/thumb/R120x174.q85/?fname=http%3A%2F%2Ft1.daumcdn.net%2Flbook%2Fimage%2F541130%3Ftimestamp%3D20261020110946'),
  ('a0000000-0000-4000-8000-000000000004', '아몬드',        '손원평',          'book',  'kakao', '9788936434267', 'https://search1.kakaocdn.net/thumb/R120x174.q85/?fname=http%3A%2F%2Ft1.daumcdn.net%2Flbook%2Fimage%2F532619%3Ftimestamp%3D20231124191358'),
  ('a0000000-0000-4000-8000-000000000005', '불편한 편의점', '김호연',          'book',  'kakao', '9791161571188', 'https://search1.kakaocdn.net/thumb/R120x174.q85/?fname=http%3A%2F%2Ft1.daumcdn.net%2Flbook%2Fimage%2F5643183%3Ftimestamp%3D20261120121740'),
  ('a0000000-0000-4000-8000-000000000006', '기생충',        '봉준호',          'movie', 'tmdb',  'movie:496243',  'https://image.tmdb.org/t/p/w342/jjHccoFjbqlfr4VGLVLT7yek0Xn.jpg'),
  ('a0000000-0000-4000-8000-000000000007', '헤어질 결심',   '박찬욱',          'movie', 'tmdb',  'movie:705996',  'https://image.tmdb.org/t/p/w342/rXEJ28XDQsogIGqwVEgwM2oDdpl.jpg'),
  ('a0000000-0000-4000-8000-000000000008', '인터스텔라',    '크리스토퍼 놀란', 'movie', 'tmdb',  'movie:157336',  'https://image.tmdb.org/t/p/w342/gDN2NWtHbs8ZWEBQM8Dh5OVXdb4.jpg'),
  ('a0000000-0000-4000-8000-000000000009', '오징어 게임',   '황동혁',          'drama', 'tmdb',  'tv:93405',      'https://image.tmdb.org/t/p/w342/yACIAqAkSLkX4coHafpyLWAtQjw.jpg'),
  ('a0000000-0000-4000-8000-000000000010', '나의 아저씨',   '김원석',          'drama', 'tmdb',  'tv:76662',      'https://image.tmdb.org/t/p/w342/aPjpO3UBZ8v4rmj1RmMS1CkypDq.jpg');

-- 아직 남아 있는 manual seed 작품마다 합칠 대상(검색으로 저장된 같은 작품) 찾기. 없으면 target_id = null
create temp table seed_target on commit drop as
select f.*, (
  select w.id
  from public.works w
  where w.id <> f.seed_id
    and (
      (w.source = f.source and w.external_id = f.external_id)
      or (
        w.source is distinct from 'manual'
        and (w.type = 'book') = (f.type = 'book')
        and (pg_temp.norm(w.title) = pg_temp.norm(f.title) or pg_temp.norm(w.title) like pg_temp.norm(f.title) || '(%')
      )
    )
  order by (w.source = f.source and w.external_id = f.external_id) desc, w.created_at
  limit 1
) as target_id
from seed_fix f
where exists (select 1 from public.works w where w.id = f.seed_id and w.source = 'manual');

-- A. 합치기: 평가 → 글 → 매칭 순으로 옮기고 manual 작품 삭제
update public.user_works uw
set work_id = t.target_id
from seed_target t
where t.target_id is not null
  and uw.work_id = t.seed_id
  and not exists (select 1 from public.user_works x where x.user_id = uw.user_id and x.work_id = t.target_id);

delete from public.user_works uw using seed_target t
where t.target_id is not null and uw.work_id = t.seed_id;  -- 양쪽 다 평가한 사람: 검색 작품 쪽 평가를 남김

update public.posts p   set work_id = t.target_id from seed_target t where t.target_id is not null and p.work_id = t.seed_id;
update public.matches m set work_id = t.target_id from seed_target t where t.target_id is not null and m.work_id = t.seed_id;

update public.works w set cover_url = t.cover_url
from seed_target t where t.target_id is not null and w.id = t.target_id and w.cover_url is null;

delete from public.works w using seed_target t where t.target_id is not null and w.id = t.seed_id;

-- B. 합칠 대상이 없으면: 그 자리에서 실제 작품 정보로 바꾸기 (id 그대로라 평가 · 글 · 매칭은 그대로)
update public.works w
set source = t.source, external_id = t.external_id, cover_url = t.cover_url, title = t.title, creator = t.creator
from seed_target t
where t.target_id is null and w.id = t.seed_id;

commit;

-- 확인: 10줄이 나오고, 모두 source가 kakao/tmdb, has_cover = true 이면 성공. manual_left = 0 이어야 한다
select f.title, w.id, w.source, w.external_id, (w.cover_url is not null) as has_cover,
  (select count(*) from public.user_works uw where uw.work_id = w.id) as ratings,
  (select count(*) from public.posts p where p.work_id = w.id) as posts,
  (select count(*) from public.works where source = 'manual') as manual_left
from (values ('데미안', 'book'), ('채식주의자', 'book'), ('82년생 김지영', 'book'), ('아몬드', 'book'), ('불편한 편의점', 'book'),
             ('기생충', 'movie'), ('헤어질 결심', 'movie'), ('인터스텔라', 'movie'), ('오징어 게임', 'drama'), ('나의 아저씨', 'drama')) as f(title, type)
left join lateral (
  select * from public.works w
  where (w.type = 'book') = (f.type = 'book')
    and (regexp_replace(lower(w.title), '\s', '', 'g') = regexp_replace(lower(f.title), '\s', '', 'g')
         or regexp_replace(lower(w.title), '\s', '', 'g') like regexp_replace(lower(f.title), '\s', '', 'g') || '(%')
  order by w.created_at limit 1
) w on true;
