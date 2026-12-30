# 베타 지표 · 행동 로그 (담당: 남길)

지인 베타에서 볼 가설 · 지표 · 실패 조건은 노션 "Wave 2-2 > 지인 베타"를 따른다. 이 문서는 그 숫자를 **어디서 어떻게 세는지**만 적는다.

## 기록은 두 종류
| 종류 | 무엇 | 어디에 남나 |
|---|---|---|
| 이미 남는 기록 | 가입, 평가, 글, 댓글, 좋아요, 팔로우, 매칭, 메시지, 차단, 알림 읽음 | 각 테이블 (`profiles`, `user_works`, `posts`, `comments`, `post_likes`, `comment_likes`, `follows`, `matches`, `messages`, `user_blocks`, `notifications.read_at`) |
| 행동 로그 (이벤트) | 화면을 보거나 누르기만 해서 DB에 흔적이 안 남는 행동 | `events` 테이블 (아래 13개) |

이미 테이블에 남는 행동은 이벤트로 또 남기지 않는다 (같은 숫자를 두 곳에서 세면 어긋난다).

## 행동 로그 13개 (`lib/events.ts`)
| 이름 | 언제 남나 | 함께 남는 정보 (`properties`) | 남기는 곳 |
|---|---|---|---|
| `app_visit` | 앱을 엶 (사람당 1시간에 한 번) | `source`: `email`(알림 메일 링크) / `direct`, `standalone`: 홈 화면에 설치한 앱으로 열었으면 true | `components/VisitTracker.tsx` (`app/layout.tsx`) |
| `post_write_opened` | 새 글 쓰기 화면에 들어옴 | `work_id` (작품을 골라서 들어왔으면) | `app/board/new/page.tsx` |
| `post_viewed` | 남의 글 상세를 엶 (내 글 제외) | `post_id` | `app/board/[postId]/page.tsx` |
| `spoiler_revealed` | 남의 스포일러 글에서 "스포일러 확인하기"를 누름 (12/31~, 댓글 스포일러 제외) | `post_id` | `app/board/[postId]/PostBody.tsx` |
| `profile_viewed` | 다른 사람 프로필을 봄 (내 프로필 제외) | `profile_id` | `app/profile/ProfileView.tsx` |
| `chat_clicked` | "대화하기"를 누름 | `match_id`, `from`: `profile` / `match` | `components/ChatButton.tsx` |
| `match_viewed` | 오늘의 매칭 화면을 봄 | `match_count` (그때 보인 매칭 수) | `app/match/page.tsx` |
| `phone_verify_viewed` | 채팅을 열었는데 휴대폰 인증 화면이 나옴 | 없음 | `app/chat/PhoneVerify.tsx` |
| `phone_verify_completed` | 휴대폰 인증을 마침 | 없음 | `app/chat/PhoneVerify.tsx` |
| `login_prompt_shown` | 로그인 팝업이 뜸 (12/28~) | `trigger`: `like`(글 · 댓글 좋아요) / `comment` / `bookmark` / `link`(로그인 필요한 화면 링크) / `page`(로그인 안 하고 채팅 탭) / `redirect`(주소 직접 열기), `next`: 로그인 후 가려던 화면 | `lib/loginGate.ts` `openLogin` |
| `onboarding_completed` | 첫 온보딩(닉네임)을 마침 = 가입 완료 (12/28~) | 없음 | `app/onboarding/OnboardingFlow.tsx` |
| `match_started` | 매칭 시작하기를 끝까지 마쳐 매칭이 켜짐 (12/28~) | 없음 | `app/match/start/MatchSetupFlow.tsx` |
| `match_stopped` | 매칭 중지 (12/28~) | 없음 | `app/match/StopMatchingButton.tsx` |

- (12/28~) **로그인 안 한 방문자**도 `app_visit` · `login_prompt_shown`은 남는다. `user_id`는 비어 있고 `properties.anon_id`(브라우저마다 만든 임의 id, localStorage `bingo_anon_id`)로 센다.
  로그인한 뒤의 모든 이벤트에도 같은 `anon_id`가 남아서, "로그인 전 방문 → 나중에 로그인"을 이을 수 있다. 로그인하면 1시간을 기다리지 않고 본인 이름으로 `app_visit`을 한 번 더 남긴다.

- 화면 조회(`post_viewed`, `profile_viewed`, `match_viewed`, `post_write_opened`)는 화면이 보일 때마다 남는다 (뒤로 가기로 다시 봐도). 사람 수는 아래 SQL처럼 사람 · 날짜로 묶어 센다.
- **글 조회수**(아직 화면에는 안 보임): 한 사람이 한 글을 하루(한국 시간)에 여러 번 봐도 1번, 글쓴이 본인은 제외. `post_viewed`를 글 · 사람 · 날짜로 묶어 센다. 본 기록을 모두 남기므로 기준을 바꿔도 12/12 기록부터 다시 셀 수 있다. 로그인 안 한 사람이 본 것은 안 남는다. 스포일러 글도 상세를 열면 1번이고, 눌러서 본 횟수는 `spoiler_revealed`로 따로 센다.
- 개발 서버(`npm run dev`)에서는 화면 조회가 두 번씩 남을 수 있다. 팀 계정은 아래 SQL에서 빼므로 지표에는 영향 없음.
- 프로필의 "대화하기"는 아직 대화방이 없으면 `match_id`가 `direct-상대id` 모양이다.
- 저장: `POST /api/events` (`app/api/events/route.ts`). 목록에 없는 이름은 거절하고, 목록에 없는 칸은 버린다. 기록에 실패해도 화면 동작에는 영향 없음.
- 위 13개와 별도로 `contact_sent`(문의 보냄)를 서버(`app/contact/actions.ts`)가 직접 남긴다. `kind`: `question`(문의) / `problem`(불편/오류) / `suggestion`(제안). 문의 횟수 제한에도 쓰고, 문의 내용은 남기지 않는다.
- 조회: `events`에는 조회 정책이 없어서 앱에서는 못 읽는다. **Supabase 대시보드 > SQL Editor**에서만 본다.
- 탈퇴한 사람은 글 · 메시지 · 매칭이 함께 지워지고, 이벤트는 `user_id`만 비워진다 → 탈퇴자 기록 일부는 계산에서 빠진다.

## 핵심 지표 (NSM · Activation, 12/28 확정)
관리자 화면(`/admin`) 맨 아래 "핵심 지표" 보드가 자동으로 계산한다 (`app/admin/northStar.ts`). 아래는 그 정의.
- **NSM: 주간 교류한 사용자 수** = WAU × 참여율 × 교류 성공률
  - WAU: 그 주(월~일, 한국 시간)에 로그인한 상태로 앱을 연 사람 (`app_visit`)
  - 참여율 = WAU 중 그 주에 글을 썼거나 AI 매칭(오후 6시)을 받은 사람 / WAU
  - 교류 성공률 = 참여한 사람 중 그 주에 교류가 있었던 사람 / 참여한 사람
- **교류 (0/1)**: 셋 중 하나라도
  1. 내 글에 남이 댓글을 담 (내 글에 단 내 댓글은 제외)
  2. 남의 글에 내가 댓글을 담
  3. 한 채팅방에서 대화 3턴 이상. 같은 사람이 연달아 보낸 메시지는 한 턴 → A→B→A부터 (인사만 주고받은 2턴은 제외). 3턴째 메시지부터 그 방의 두 사람 모두 교류로 본다
- **Activation rate** = 가입 후 72시간 안에 교류한 사람 / 가입한 지 72시간이 지난 사람
- 세는 사람에서 팀(관리자) · 테스트 계정(@example.com)은 뺀다. 교류 **상대**가 팀이면 센다 (그 사람이 겪은 교류는 진짜라서), 테스트 계정이면 안 센다.
- 채팅은 보낸 사람 · 시각만 쓴다. 메시지 내용은 읽지 않는다.

## SQL 쓰는 법
SQL Editor에 **맨 위 "공통" 부분 + 보고 싶은 지표 하나**를 붙여 넣고 실행한다.
- `팀원 이메일`: 팀 계정을 빼기 위해 실행할 때 직접 채운다 (저장소가 공개라 여기 적지 않는다). 관리자(`admins`)는 자동으로 빠진다.
- `베타 시작`: 베타 시작일 (한국 시각). 이날 이후 가입한 사람만 센다.
- 날짜는 모두 한국 시각 기준.

### 공통 (항상 맨 위에)
```sql
with
params as (select timestamptz '2026-12-13 00:00+09' as beta_start),   -- 베타 시작
team as (
  select user_id from public.admins
  union
  select id from auth.users where email in ('팀원 이메일1', '팀원 이메일2')
),
testers as (   -- 지표를 볼 사람: 베타 시작 후 가입, 팀 제외
  select p.id, p.created_at, (p.created_at at time zone 'Asia/Seoul')::date as signup_day
  from public.profiles p, params
  where p.created_at >= params.beta_start and p.id not in (select user_id from team)
)
```

### 0. 로그가 잘 쌓이는지 (최근 24시간 이벤트 수)
```sql
select name, count(*) as events, count(distinct user_id) as people
from public.events
where created_at > now() - interval '24 hours'
group by name order by name;
```
(이 쿼리는 공통 부분 없이 단독 실행)

### H1. 감상글을 부담 없이 남기는가
실패 조건: 감상글 0개인 사람 50% 이상, 또는 1개인 사람 80% 이상
```sql
-- (공통 부분 아래에 이어서)
, per_user as (
  select t.id, count(po.id) as posts
  from testers t left join public.posts po on po.author_id = t.id
  group by t.id
)
select
  count(*) as testers,
  round(100.0 * count(*) filter (where posts = 0) / nullif(count(*), 0), 1) as pct_0_posts,
  round(100.0 * count(*) filter (where posts = 1) / nullif(count(*), 0), 1) as pct_1_post,
  round(100.0 * count(*) filter (where posts >= 2) / nullif(count(*), 0), 1) as pct_2plus_posts
from per_user;
```

글쓰기 화면에 들어왔다가 안 쓴 비율 (사람 · 날짜 기준)
```sql
, opened as (
  select distinct e.user_id, (e.created_at at time zone 'Asia/Seoul')::date as day
  from public.events e join testers t on t.id = e.user_id
  where e.name = 'post_write_opened'
),
wrote as (
  select distinct author_id as user_id, (created_at at time zone 'Asia/Seoul')::date as day
  from public.posts
)
select
  count(*) as opened_days,
  count(w.user_id) as wrote_same_day,
  round(100.0 * (count(*) - count(w.user_id)) / nullif(count(*), 0), 1) as pct_left_without_writing
from opened o left join wrote w using (user_id, day);
```

읽기만 하는 사람 (글은 안 쓰고 남의 글만 연 사람)
```sql
, readers as (
  select distinct e.user_id from public.events e join testers t on t.id = e.user_id where e.name = 'post_viewed'
),
writers as (select distinct author_id as user_id from public.posts)
select
  (select count(*) from testers) as testers,
  (select count(*) from readers) as readers,
  (select count(*) from readers r where r.user_id not in (select user_id from writers)) as read_only;
```

### H2. 다른 관점의 사람과 대화하는가
댓글 1개 이상 단 사람 비율
```sql
select
  count(*) as testers,
  count(*) filter (where exists (select 1 from public.comments c where c.author_id = t.id)) as commented,
  round(100.0 * count(*) filter (where exists (select 1 from public.comments c where c.author_id = t.id)) / nullif(count(*), 0), 1) as pct
from testers t;
```

매칭 → 대화 (AI 매칭만, 프로필에서 시작한 대화 `direct` 제외)
실패 조건: 매칭의 절반 이상이 48시간 안에 첫 메시지 없음
```sql
, m as (
  select mt.*
  from public.matches mt
  where mt.match_type <> 'direct'
    and (mt.user_a in (select id from testers) or mt.user_b in (select id from testers))
),
stats as (
  select m.id, m.match_type, m.created_at,
    min(ms.created_at) as first_message_at,
    count(ms.id) as messages,
    count(distinct ms.sender_id) as senders
  from m left join public.messages ms on ms.match_id = m.id
  group by m.id, m.match_type, m.created_at
)
select
  match_type,
  count(*) as matches,
  count(first_message_at) as started,
  round(100.0 * count(*) filter (where first_message_at < created_at + interval '48 hours') / nullif(count(*), 0), 1) as pct_started_within_48h,
  count(*) filter (where senders = 2) as both_replied,
  count(*) filter (where messages >= 5) as five_plus_messages,
  round(avg(extract(epoch from first_message_at - created_at) / 3600)::numeric, 1) as avg_hours_to_first_message
from stats
group by rollup (match_type)
order by match_type;
```
(`match_type`이 비어 있는 마지막 줄이 전체 합계)

매칭을 보고도 대화 안 한 사람 vs 아예 안 본 사람 (매칭 받은 사람 기준)
```sql
, got as (   -- 매칭을 받은 테스터와 그 매칭
  select t.id as user_id, mt.id as match_id, mt.created_at
  from testers t join public.matches mt on t.id in (mt.user_a, mt.user_b)
  where mt.match_type <> 'direct'
)
select
  count(*) as received,
  count(*) filter (where viewed) as viewed,
  count(*) filter (where viewed and not sent) as viewed_but_no_message,
  count(*) filter (where not viewed and not sent) as never_viewed
from (
  select g.*,
    exists (select 1 from public.events e where e.user_id = g.user_id and e.name = 'match_viewed'
            and e.created_at between g.created_at and g.created_at + interval '24 hours') as viewed,
    exists (select 1 from public.messages ms where ms.match_id = g.match_id and ms.sender_id = g.user_id) as sent
  from got g
) x;
```

프로필 조회 → 대화하기 클릭 (사람 기준)
```sql
select
  count(distinct e.user_id) filter (where e.name = 'profile_viewed') as viewed_profile,
  count(distinct e.user_id) filter (where e.name = 'chat_clicked' and e.properties->>'from' = 'profile') as clicked_chat_on_profile,
  count(distinct e.user_id) filter (where e.name = 'chat_clicked' and e.properties->>'from' = 'match') as clicked_chat_on_match
from public.events e join testers t on t.id = e.user_id;
```

### 재방문 · 리텐션
실패 조건: 50% 이상 재방문 없음, 또는 D3 리텐션 30% 미만
- Dn: 가입한 날로부터 n일째 되는 날 들어왔는지 (가입한 지 n일이 지난 사람만 센다)
- 재방문: 가입한 날 말고 다른 날 한 번이라도 들어왔는지
```sql
, visits as (
  select distinct e.user_id, (e.created_at at time zone 'Asia/Seoul')::date as day
  from public.events e join testers t on t.id = e.user_id
  where e.name = 'app_visit'
),
today as (select (now() at time zone 'Asia/Seoul')::date as d)
select
  count(*) as testers,
  round(100.0 * count(*) filter (where exists (select 1 from visits v where v.user_id = t.id and v.day > t.signup_day)) / nullif(count(*), 0), 1) as pct_revisited,
  round(100.0 * count(*) filter (where exists (select 1 from visits v where v.user_id = t.id and v.day = t.signup_day + 1))
        / nullif(count(*) filter (where t.signup_day + 1 <= (select d from today)), 0), 1) as d1,
  round(100.0 * count(*) filter (where exists (select 1 from visits v where v.user_id = t.id and v.day = t.signup_day + 3))
        / nullif(count(*) filter (where t.signup_day + 3 <= (select d from today)), 0), 1) as d3,
  round(100.0 * count(*) filter (where exists (select 1 from visits v where v.user_id = t.id and v.day = t.signup_day + 5))
        / nullif(count(*) filter (where t.signup_day + 5 <= (select d from today)), 0), 1) as d5
from testers t;
```

홈 화면 설치 여부별 재방문 (한 번이라도 설치한 앱으로 연 사람 vs 아닌 사람)
```sql
, visits as (
  select e.user_id, (e.created_at at time zone 'Asia/Seoul')::date as day, (e.properties->>'standalone')::boolean as standalone
  from public.events e join testers t on t.id = e.user_id
  where e.name = 'app_visit'
),
per_user as (
  select t.id, bool_or(v.standalone) as installed,
    count(distinct v.day) filter (where v.day > t.signup_day) as revisit_days
  from testers t left join visits v on v.user_id = t.id
  group by t.id
)
select coalesce(installed, false) as installed, count(*) as people,
  round(100.0 * count(*) filter (where revisit_days > 0) / nullif(count(*), 0), 1) as pct_revisited,
  round(avg(revisit_days), 1) as avg_revisit_days
from per_user group by 1;
```

알림 메일로 들어온 방문
```sql
select (e.created_at at time zone 'Asia/Seoul')::date as day,
  count(*) filter (where e.properties->>'source' = 'email') as from_email,
  count(*) as all_visits
from public.events e join testers t on t.id = e.user_id
where e.name = 'app_visit'
group by 1 order by 1;
```
