-- =========================================================
-- BINGO 샘플 데이터 (seed) — 담당: 준희
-- Supabase 대시보드 > SQL Editor 에 통째로 붙여넣고 Run
--
-- 전제: 테스트 계정 test1@example.com ~ test5@example.com 이 Authentication에 이미 있고,
--       profiles 행도 자동 생성돼 있다. (비밀번호는 이 파일에 쓰지 않는다)
--
-- 여러 번 실행해도 된다. 맨 위에서 테스트 계정 5명이 쓴 comments · posts, 5명의 user_works를 지우고 다시 넣는다.
-- 작품(works)은 지우지 않는다: 카카오 · TMDB의 실제 작품 정보(source, external_id, 표지)로 넣고,
--   같은 작품이 이미 있으면(작품 검색으로 누가 먼저 저장했으면) 그 작품을 그대로 쓴다. → 검색으로 고른 작품과 하나로 합쳐진다
--   ⚠️ 예전 seed(source = 'manual')를 실행한 적이 있으면 먼저 migrations/20261205_junehee_merge_seed_works.sql 을 실행한다
--
-- id 고정: posts c1000000-0000-4000-8000-0000000000NN (01~15), comments c2000000-0000-4000-8000-0000000000NN (01~10)
--   작품 id는 고정하지 않는다 (이미 있는 작품을 쓸 수 있어서). 아래에서는 작품을 번호 1~10으로 부른다
-- =========================================================

begin;

-- ---------------------------------------------------------
-- 0. 테스트 계정 id 찾기 (n = 1~5 → test{n}@example.com)
-- ---------------------------------------------------------
create temp table seed_users on commit drop as
select
  substring(u.email from 'test(\d)@')::int as n,
  u.id
from auth.users u
where u.email in (
  'test1@example.com', 'test2@example.com', 'test3@example.com',
  'test4@example.com', 'test5@example.com'
);

do $$
begin
  if (select count(*) from seed_users) <> 5 then
    raise exception '테스트 계정 5개(test1~5@example.com)를 찾지 못했어요. 지금 찾은 수: %',
      (select count(*) from seed_users);
  end if;
  if (select count(*) from public.profiles where id in (select id from seed_users)) <> 5 then
    raise exception '테스트 계정의 profiles 행이 5개가 아니에요.';
  end if;
end $$;

-- ---------------------------------------------------------
-- 1. 기존 샘플 데이터 지우기
-- ---------------------------------------------------------
delete from public.comments   where author_id in (select id from seed_users);
delete from public.posts      where author_id in (select id from seed_users);  -- 그 글에 달린 댓글도 같이 지워짐
delete from public.user_works where user_id   in (select id from seed_users);

-- ---------------------------------------------------------
-- 2. profiles: 닉네임 · 취향 소개글 · 온보딩 완료 (openchat_url은 비움)
-- ---------------------------------------------------------
update public.profiles p
set nickname     = v.nickname,
    preference   = v.preference,
    openchat_url = null,
    onboarded    = true
from (values
  (1, '밤새읽는고양이42', '잠들기 전에 책 한 권, 주말엔 영화 두 편. 인물의 성장 이야기와 여운이 긴 결말을 좋아해요.'),
  (2, '극장맨앞줄',       'SF랑 스케일 큰 영화는 무조건 극장에서. 문장보다 이미지로 기억되는 작품을 좋아합니다.'),
  (3, '책갈피수집가',     '밑줄 긋는 맛에 책을 읽어요. 감정을 과장하지 않고 담담하게 그리는 이야기가 취향이에요.'),
  (4, '엔딩크레딧까지',   '드라마 정주행 전문. 설정이 탄탄하고 몰입감 있는 장르물을 좋아하고, 교훈적인 이야기는 조금 피곤해요.'),
  (5, '느린산책자',       '자극적인 것보다 따뜻하고 소소한 이야기가 좋아요. 읽고 나서 누군가에게 다정해지는 책이면 최고.')
) as v(n, nickname, preference)
join seed_users s on s.n = v.n
where p.id = s.id;

-- ---------------------------------------------------------
-- 3. works: 책 5개 + 영화·드라마 5개 (카카오 · TMDB 실제 정보. 2026-12-05 조회)
--    같은 작품이 이미 있으면 그걸 쓰고, 없으면 새로 넣는다 → seed_work_ids (번호 n → 작품 id)
-- ---------------------------------------------------------
create function pg_temp.norm(t text) returns text
language sql immutable as $$ select regexp_replace(lower(t), '\s', '', 'g') $$;

create temp table seed_works (
  n int, title text, creator text, type text, source text, external_id text, cover_url text
) on commit drop;

insert into seed_works values
  (1,  '데미안',        '헤르만 헤세',     'book',  'kakao', '9788937460449', 'https://search1.kakaocdn.net/thumb/R120x174.q85/?fname=http%3A%2F%2Ft1.daumcdn.net%2Flbook%2Fimage%2F540810%3Ftimestamp%3D20261203111034'),
  (2,  '채식주의자',    '한강',            'book',  'kakao', '9788936434595', 'https://search1.kakaocdn.net/thumb/R120x174.q85/?fname=http%3A%2F%2Ft1.daumcdn.net%2Flbook%2Fimage%2F6042324%3Ftimestamp%3D20261117120606'),
  (3,  '82년생 김지영', '조남주',          'book',  'kakao', '9788937473135', 'https://search1.kakaocdn.net/thumb/R120x174.q85/?fname=http%3A%2F%2Ft1.daumcdn.net%2Flbook%2Fimage%2F541130%3Ftimestamp%3D20261020110946'),
  (4,  '아몬드',        '손원평',          'book',  'kakao', '9788936434267', 'https://search1.kakaocdn.net/thumb/R120x174.q85/?fname=http%3A%2F%2Ft1.daumcdn.net%2Flbook%2Fimage%2F532619%3Ftimestamp%3D20231124191358'),
  (5,  '불편한 편의점', '김호연',          'book',  'kakao', '9791161571188', 'https://search1.kakaocdn.net/thumb/R120x174.q85/?fname=http%3A%2F%2Ft1.daumcdn.net%2Flbook%2Fimage%2F5643183%3Ftimestamp%3D20261120121740'),
  (6,  '기생충',        '봉준호',          'movie', 'tmdb',  'movie:496243',  'https://image.tmdb.org/t/p/w342/jjHccoFjbqlfr4VGLVLT7yek0Xn.jpg'),
  (7,  '헤어질 결심',   '박찬욱',          'movie', 'tmdb',  'movie:705996',  'https://image.tmdb.org/t/p/w342/rXEJ28XDQsogIGqwVEgwM2oDdpl.jpg'),
  (8,  '인터스텔라',    '크리스토퍼 놀란', 'movie', 'tmdb',  'movie:157336',  'https://image.tmdb.org/t/p/w342/gDN2NWtHbs8ZWEBQM8Dh5OVXdb4.jpg'),
  (9,  '오징어 게임',   '황동혁',          'drama', 'tmdb',  'tv:93405',      'https://image.tmdb.org/t/p/w342/yACIAqAkSLkX4coHafpyLWAtQjw.jpg'),
  (10, '나의 아저씨',   '김원석',          'drama', 'tmdb',  'tv:76662',      'https://image.tmdb.org/t/p/w342/aPjpO3UBZ8v4rmj1RmMS1CkypDq.jpg');

-- "같은 작품": (source, external_id)가 같거나, 책/영상 구분이 같고 제목이 같다 (띄어쓰기 무시, "제목(양장본)" 같은 꼬리 허용)
create function pg_temp.same_work(w public.works, s seed_works) returns boolean
language sql stable as $$
  select (w.source = s.source and w.external_id = s.external_id)
      or (w.source is distinct from 'manual'
          and (w.type = 'book') = (s.type = 'book')
          and (pg_temp.norm(w.title) = pg_temp.norm(s.title) or pg_temp.norm(w.title) like pg_temp.norm(s.title) || '(%'))
$$;

-- 없는 작품만 새로 넣기
insert into public.works (title, creator, type, cover_url, source, external_id)
select s.title, s.creator, s.type, s.cover_url, s.source, s.external_id
from seed_works s
where not exists (select 1 from public.works w where pg_temp.same_work(w, s));

-- 번호 → 작품 id (정확히 같은 작품 우선, 그다음 먼저 저장된 것)
create temp table seed_work_ids on commit drop as
select s.n, (
  select w.id from public.works w
  where pg_temp.same_work(w, s)
  order by (w.source = s.source and w.external_id = s.external_id) desc, w.created_at
  limit 1
) as id
from seed_works s;

-- 표지가 비어 있는 기존 작품이면 표지만 채워 준다
update public.works w set cover_url = s.cover_url
from seed_works s join seed_work_ids i on i.n = s.n
where w.id = i.id and w.cover_url is null;

do $$
begin
  if exists (select 1 from seed_work_ids where id is null) then
    raise exception '작품을 찾지 못했어요. migrations/20261205_junehee_merge_seed_works.sql 을 먼저 실행했는지 확인해 주세요';
  end if;
end $$;

-- ---------------------------------------------------------
-- 4. user_works: 사람마다 3~6개, rating 5(좋았다) / 3(그저 그랬다) / 1(별로였다)
--    같은 작품에 5점과 1점이 섞이게 ("다른 관점" 매칭 테스트용)
--      데미안 1:5 vs 3:1 / 채식주의자 2:5 vs 1:1 / 기생충 1:5 vs 2:1
--      헤어질 결심 3:5 vs 5:1 / 인터스텔라 2:5 vs 4:1 / 오징어 게임 4:5 vs 3:1
--      아몬드 3:5 vs 5:1 / 불편한 편의점 5:5 vs 4:1 / 나의 아저씨 1:5, 3:5 (같은 관점)
-- ---------------------------------------------------------
insert into public.user_works (user_id, work_id, rating, created_at)
select s.id, w.id, v.rating, now() - interval '8 days'
from (values
  -- test1 밤새읽는고양이42 (5개)
  (1, 1, 5),
  (1, 2, 1),
  (1, 6, 5),
  (1, 7, 3),
  (1, 10, 5),
  -- test2 극장맨앞줄 (4개)
  (2, 2, 5),
  (2, 6, 1),
  (2, 8, 5),
  (2, 9, 3),
  -- test3 책갈피수집가 (6개)
  (3, 1, 1),
  (3, 3, 3),
  (3, 4, 5),
  (3, 7, 5),
  (3, 9, 1),
  (3, 10, 5),
  -- test4 엔딩크레딧까지 (4개)
  (4, 3, 5),
  (4, 5, 1),
  (4, 8, 1),
  (4, 9, 5),
  -- test5 느린산책자 (3개)
  (5, 4, 1),
  (5, 5, 5),
  (5, 7, 1)
) as v(n, work_n, rating)
join seed_users s on s.n = v.n
join seed_work_ids w on w.n = v.work_n;

-- ---------------------------------------------------------
-- 5. posts 15개: 같은 작품에 관점이 다른 글 2~3개씩, 최근 1주일 안
--    (글쓴이의 user_works 평가와 글의 관점이 맞게)
-- ---------------------------------------------------------
insert into public.posts (id, author_id, work_id, content, created_at)
select v.id::uuid, s.id, w.id, v.content, now() - v.ago::interval
from (values
  -- 데미안: 1(5점) vs 3(1점)
  ('c1000000-0000-4000-8000-000000000001', 1, 1,
   '스무 살에 읽었을 때는 어렵기만 했는데, 다시 읽으니 싱클레어가 꼭 나 같았다. 알을 깨고 나온다는 게 누군가를 따라가는 게 아니라 내 안의 목소리를 듣는 거라는 걸 이제야 알 것 같다. 밑줄을 너무 많이 그어서 책이 엉망이 됐다.',
   '6 days 20 hours'),
  ('c1000000-0000-4000-8000-000000000002', 3, 1,
   '고전이라 기대하고 읽었는데 솔직히 잘 안 맞았다. 데미안이 너무 완벽한 인도자로만 그려져서 싱클레어가 스스로 성장한다기보다 이끌려 가는 느낌이었다. 상징이 많아서 문장마다 멈추게 되니 몰입이 자꾸 끊겼다.',
   '6 days 4 hours'),
  -- 채식주의자: 2(5점) vs 1(1점)
  ('c1000000-0000-4000-8000-000000000003', 2, 2,
   '책인데 장면이 영화처럼 머릿속에 박혔다. 영혜는 거의 말을 하지 않는데, 주변 사람들 시선으로만 보여 주니까 오히려 그 침묵이 더 크게 들린다. 불편한데 눈을 뗄 수 없는 이미지들이 며칠째 생각난다.',
   '5 days 22 hours'),
  ('c1000000-0000-4000-8000-000000000004', 1, 2,
   '좋은 작품이라는 건 알겠는데 읽는 내내 너무 힘들었다. 영혜의 마음을 끝까지 이해할 수 없어서 바깥에서 고통을 구경하는 기분이 들었다. 성장하거나 회복하는 이야기를 좋아하는 나한테는 버거운 책이었다.',
   '5 days 10 hours'),
  -- 기생충: 1(5점) vs 2(1점)
  ('c1000000-0000-4000-8000-000000000005', 1, 6,
   '계단이랑 냄새, 이 두 가지로 계급을 이렇게 선명하게 보여 줄 수 있다니. 웃으면서 보다가 어느 순간 웃음이 싹 사라지는 흐름이 대단했다. 마지막 장면의 기우 표정이 아직도 생각난다.',
   '5 days 2 hours'),
  ('c1000000-0000-4000-8000-000000000006', 2, 6,
   '연출은 감탄하면서 봤지만 메시지가 너무 직접적이라 오히려 힘이 빠졌다. 상징 하나하나에 설명이 붙어 있는 느낌이랄까. 후반부 폭력은 갑작스럽게 느껴졌고, 다시 볼 생각은 별로 안 든다.',
   '4 days 18 hours'),
  -- 헤어질 결심: 3(5점) vs 5(1점) vs 1(3점)
  ('c1000000-0000-4000-8000-000000000007', 3, 7,
   '사랑한다는 말이 한 번도 나오지 않는데 영화 전체가 고백 같았다. 번역기를 거친 서래의 말투, 산과 바다의 대비, 붕괴라는 단어까지 전부 계산돼 있다. 두 번째 볼 때 훨씬 더 좋았다.',
   '4 days 6 hours'),
  ('c1000000-0000-4000-8000-000000000008', 5, 7,
   '다들 인생 영화라고 해서 봤는데 나는 끝까지 감정을 따라가지 못했다. 장면은 아름다운데 인물들이 서로 왜 끌리는지 납득이 안 돼서, 마지막 장면도 슬프기보다 멍했다. 따뜻한 이야기를 좋아하는 사람에겐 차갑게 느껴질 수 있다.',
   '3 days 23 hours'),
  ('c1000000-0000-4000-8000-000000000009', 1, 7,
   '영상미와 대사는 정말 좋았다. 다만 수사극과 멜로가 섞이면서 중반부가 조금 늘어지는 느낌이 있었다. 좋았던 장면은 많은데 한 편의 이야기로는 아직 정리가 안 된다. 한 번 더 보면 달라질지도.',
   '3 days 12 hours'),
  -- 인터스텔라: 2(5점) vs 4(1점)
  ('c1000000-0000-4000-8000-000000000010', 2, 8,
   '아이맥스로 다시 봤는데 또 울었다. 밀러 행성의 파도 장면에서 숨을 못 쉬었고, 쿠퍼가 밀린 영상 메시지를 보는 장면은 몇 번을 봐도 무너진다. 과학 이야기인 척하는 부모와 자식 이야기라서 더 좋다.',
   '3 days 1 hour'),
  ('c1000000-0000-4000-8000-000000000011', 4, 8,
   '세 시간 가까이 설명을 듣는 기분이었다. 설정은 흥미로운데 대사로 이론을 너무 많이 풀어서 몰입이 깨졌고, 사랑이 차원을 넘는다는 결론은 좀 억지스러웠다. 음악은 정말 좋았다.',
   '2 days 15 hours'),
  -- 오징어 게임: 4(5점) vs 3(1점)
  ('c1000000-0000-4000-8000-000000000012', 4, 9,
   '하루 만에 정주행했다. 어릴 때 하던 놀이를 이렇게 무섭게 바꿀 수 있다니 설정이 미쳤다. 게임마다 규칙이 단순해서 바로 이해되니까 긴장감이 끝까지 간다. 구슬치기 에피소드는 레전드.',
   '2 days 3 hours'),
  ('c1000000-0000-4000-8000-000000000013', 3, 9,
   '화제작이라 끝까지 보긴 했는데 폭력 묘사가 너무 많아서 지쳤다. 인물들 사연을 쌓아 놓고 바로 죽이는 방식이 반복되니까 나중에는 감정이 무뎌졌다. 사회 비판도 대사로 직접 말해서 여운이 덜했다.',
   '1 day 20 hours'),
  -- 불편한 편의점: 5(5점) vs 4(1점)
  ('c1000000-0000-4000-8000-000000000014', 5, 5,
   '퇴근길 지하철에서 읽다가 몇 번이나 울컥했다. 독고 씨가 손님 한 명 한 명에게 건네는 말이 크지 않아서 더 따뜻했다. 다 읽고 동네 편의점 사장님께 괜히 한 번 더 인사하게 됐다.',
   '1 day 5 hours'),
  ('c1000000-0000-4000-8000-000000000015', 4, 5,
   '착한 이야기인 건 알겠는데 너무 예상대로 흘러가서 심심했다. 에피소드마다 결국 다 좋은 사람이 되는 구조라 긴장감이 없었다. 마음이 지쳐 있을 때 읽으면 위로가 될 수도 있겠다.',
   '7 hours')
) as v(id, n, work_n, content, ago)
join seed_users s on s.n = v.n
join seed_work_ids w on w.n = v.work_n;

-- ---------------------------------------------------------
-- 6. comments 10개: 다른 사람 글에 단 댓글 (글보다 나중 시간)
-- ---------------------------------------------------------
insert into public.comments (id, post_id, author_id, content, created_at)
select v.id::uuid, v.post_id::uuid, s.id, v.content, now() - v.ago::interval
from (values
  ('c2000000-0000-4000-8000-000000000001', 'c1000000-0000-4000-8000-000000000001', 3,
   '저는 데미안이 너무 완벽하게 그려져서 별로였는데, 내 안의 목소리라는 해석으로 보니 조금 다르게 읽히네요.', '6 days 10 hours'),
  ('c2000000-0000-4000-8000-000000000002', 'c1000000-0000-4000-8000-000000000002', 1,
   '이끌려 간다는 느낌 공감해요. 저는 그 부분이 오히려 청춘 같아서 좋았어요.', '6 days 1 hour'),
  ('c2000000-0000-4000-8000-000000000003', 'c1000000-0000-4000-8000-000000000003', 1,
   '침묵이 더 크게 들린다는 표현 좋네요. 저는 너무 힘들어서 그걸 느낄 여유가 없었어요.', '5 days 20 hours'),
  ('c2000000-0000-4000-8000-000000000004', 'c1000000-0000-4000-8000-000000000004', 2,
   '이해하려고 하지 않고 이미지로 받아들이면 덜 힘들 수도 있어요. 3부를 다시 읽어 보시는 거 추천!', '5 days 8 hours'),
  ('c2000000-0000-4000-8000-000000000005', 'c1000000-0000-4000-8000-000000000006', 1,
   '저는 그 직접적인 게 좋았는데 이렇게 볼 수도 있군요. 후반부가 갑작스럽다는 건 인정해요.', '4 days 15 hours'),
  ('c2000000-0000-4000-8000-000000000006', 'c1000000-0000-4000-8000-000000000007', 5,
   '두 번 보면 좋아지나요? 저는 한 번 보고 너무 차갑다고 느꼈는데 다시 도전해 볼까 봐요.', '4 days 2 hours'),
  ('c2000000-0000-4000-8000-000000000007', 'c1000000-0000-4000-8000-000000000008', 3,
   '왜 끌리는지 설명하지 않는 게 이 영화의 매력이라고 생각했는데, 그게 단점이 될 수도 있겠네요.', '3 days 20 hours'),
  ('c2000000-0000-4000-8000-000000000008', 'c1000000-0000-4000-8000-000000000011', 2,
   '설명이 많은 건 맞아요 ㅎㅎ 그래도 그 설명 덕분에 마지막 장면이 더 와닿았어요.', '2 days 10 hours'),
  ('c2000000-0000-4000-8000-000000000009', 'c1000000-0000-4000-8000-000000000013', 4,
   '사연 쌓고 바로 탈락시키는 게 저는 오히려 잔인하게 현실적이라서 좋았어요. 취향 차이인 듯!', '1 day 18 hours'),
  ('c2000000-0000-4000-8000-000000000010', 'c1000000-0000-4000-8000-000000000015', 5,
   '예상대로 흘러가는 게 저한테는 안심이 되는 포인트였어요. 지친 날 읽어서 더 좋았나 봐요.', '3 hours')
) as v(id, post_id, n, content, ago)
join seed_users s on s.n = v.n;

commit;

-- ---------------------------------------------------------
-- 7. 확인용: 실행 후 아래 결과가 profiles 5 / manual_works_left 0 / user_works 22 / posts 15 / comments 10 이면 성공
-- ---------------------------------------------------------
select
  (select count(*) from public.profiles where onboarded and id in (select id from auth.users where email like 'test_@example.com')) as profiles,
  (select count(*) from public.works where source = 'manual') as manual_works_left,
  (select count(*) from public.user_works where user_id in (select id from auth.users where email like 'test_@example.com')) as user_works,
  (select count(*) from public.posts where author_id in (select id from auth.users where email like 'test_@example.com')) as posts,
  (select count(*) from public.comments where author_id in (select id from auth.users where email like 'test_@example.com')) as comments;
