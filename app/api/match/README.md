# app/api/match — 담당: 준희 (확장)

## 한 줄 요약
매일 오후 6시(KST)에 자동으로 실행되어, 전체 사용자를 한 번에 서로 짝짓고(서로 추천) Claude API로 대화거리를 붙여 저장하는 서버 API. 실제 계산은 `lib/match/daily.ts`.

## 화면/파일 구성 (주소 → 파일)
| 주소 | 파일 | 설명 |
|---|---|---|
| `GET /api/match` | `app/api/match/route.ts` | 매칭 실행 (Vercel Cron이 하루 1회 호출, 화면 없음) |
| (설정) | `vercel.json` | Cron 일정: 매일 오후 6시 KST = `0 9 * * *` UTC (무료 플랜은 그 시간대 안에서 조금 늦게 돌 수 있음) |

매칭 결과를 보여 주는 화면은 [app/match/README.md](../../match/README.md) 참고.

## 구현할 기능 (우선순위 순 체크리스트)
- [x] **목업 먼저**: 실제 AI 호출 없이 정해진 규칙(같은 작품을 본 두 사람)으로 `matches`에 저장
  - 엔진: `lib/match/engine.ts` (순수 함수, 점수표 `SCORE`), 요약: `lib/match/summary.ts` (지금은 템플릿 문장)
  - **실험**: `?dry=1`이면 저장 없이 매칭 결과 · 점수 근거 · 후보 통계를 돌려준다
    `curl -H "Authorization: Bearer $CRON_SECRET" "http://localhost:3000/api/match?dry=1"`
- [x] **보호**: 요청 헤더 `Authorization: Bearer <CRON_SECRET>` 확인, 다르면 `401`
  - `process.env.CRON_SECRET` (Vercel Cron이 자동으로 이 헤더를 붙여 줌)
- [x] **데이터 읽기** (서비스 키로 전체 읽기, 채팅 `messages`는 읽지 않음) — `lib/supabase/admin.ts`
  - `user_works` (누가 무엇을 어떻게 평가했는지)
  - `posts` (감상 글: 그 작품에 둘 다 글을 썼으면 가산점), `comments` (댓글: 아직 안 씀)
- [x] **대상 나누기** (12/9): 온보딩을 끝낸 사람만. 최근 5일 안에 접속한 사람(`profiles.last_seen_at`)끼리 먼저, 그 외는 그 사람들끼리
- [x] **짝짓기** (12/9, 12/12 수정, `lib/match/engine.ts` `planDaily`): 서로 추천, 한 사람당 하루 1개. 묶음마다 세 단계
  1. 같은 작품을 본 사람 (같은 평가 > 조금 다름 > 정반대), 점수 높은 쌍부터
  2. 남은 사람은 Claude가 취향 카드 + 좋아한 · 별로였던 작품을 한 번에 보고 짝 + 대화거리를 고른다 (`taste`, `lib/match/taste.ts` `pickTastePairs`)
     - 최근 7일 안에 만난 쌍 · 차단한 쌍은 Claude에게 "묶으면 안 되는 쌍"으로 알려 주고, 돌아온 결과도 엔진이 한 번 더 걸러 낸다
     - 12/12: 취향 태그 매칭을 없앴다 (태그가 너무 넓어서 거의 모두가 겹침). `taste_profiles.tags` 칸은 지우지 않고 빈 목록으로 둔다
  3. 온보딩 목록 작품(`lib/starterWorks.ts`)만 겹치는 쌍 (12/12). 목록 작품은 거의 모두가 겹쳐서 1단계에서 빼고, 점수도 0.2배로 낮춘다. 대신 2단계 Claude에게 좋아한 · 별로였던 작품으로 같이 넘긴다
  4. 그래도 남으면 랜덤 (`random`). Claude가 실패해도 3 · 4단계로 와서 매칭은 항상 된다
  - 최근 7일 안에 매칭된 쌍은 다른 상대가 아무도 없을 때만 다시 묶는다
  - 사람 수가 홀수면 남은 한 명은 이미 짝이 있는 사람과 한 번 더 묶는다 (그 상대는 그날 2개)
  - 이번 6시 회차에 이미 매칭된 사람은 제외 (두 번 실행돼도 겹치지 않게)
- [x] **취향 카드**: `taste_profiles.summary` (`lib/match/taste.ts`). 소개글 · 평가 · 최근 글을 Claude가 1~2문장으로 정리 (좋아한 것 · 별로였던 것을 구체적으로), 재료가 바뀐 사람만 다시 만든다
  - 카드 규칙을 바꾸면 `CARD_VERSION`을 올린다 → 다음 매칭 때 모두 새로 만든다. `?dry=1`이면 새 카드를 저장하지 않는다
- [x] **Claude API**: 두 사람의 실제 데이터로 "두 분은 ~" 대화거리 한두 문장 → `matches.ai_summary` (공통점을 지어내지 않음, 종류 이름을 쓰지 않음)
  - 취향 짝은 짝지을 때 같이 받은 대화거리를 쓴다 (따로 부르지 않음). 문장 규칙은 `lib/match/summary.ts` `SUMMARY_RULES` 하나로 같이 쓴다
  - `lib/claude.ts` 사용 (기본 키 실패 시 백업 키로 자동 전환, 둘 다 실패하면 템플릿 문장)
  - 취향 카드는 5명씩 나눠 만들고, 실패하면 예전 카드를 쓰거나 건너뛴다. 취향 짝짓기는 40명씩 나눠 묻는다
- [x] **저장**: `matches` (`user_a`, `user_b`, `work_id`, `match_type`, `ai_summary`)
- [x] **이메일 알림**: 매칭된 두 사람에게 "오늘의 매칭이 도착했어요" + `/match` 링크
  - (하연) 매칭 알림(notifications)이 생기고, 매칭이 끝나면 이어서 하루 1번 알림 메일(`lib/notifications/digest.ts`)에 다른 알림과 함께 들어간다. 링크는 알림 화면 `/notifications`
- [x] 결과 반환: `{ ok: true, created: 매칭 수 }`, 실패 시 `{ ok: false, error }` + 로그

### 정할 것 (준희)
- ~~이메일 발송 서비스~~ → Gmail(nodemailer)로 하연이 붙임 (`lib/notifications/digest.ts`)
- ~~하루에 한 사람당 매칭 몇 개까지~~ → 1개 (홀수면 한 명만 2개)
- Vercel 환경 변수에 `CRON_SECRET` 넣기 (없으면 Cron이 401로 막힘)

## 쓰는 데이터 (읽기 / 쓰기: 테이블.칸)
- 읽기: `profiles.onboarded`, `profiles.last_seen_at`, `user_works.user_id`, `user_works.work_id`, `user_works.rating`, `posts.author_id`, `posts.work_id`, `posts.content`, `comments.author_id`, `comments.post_id`, `comments.content`, `profiles.id`, `profiles.nickname`, `works.title`
- 쓰기: `matches.user_a`, `matches.user_b`, `matches.work_id`, `matches.match_type`, `matches.ai_summary`
- `matches` 보안 규칙은 "당사자만 생성"이라, 이 API는 서비스 키(`SUPABASE_SERVICE_ROLE_KEY`, 서버 전용)로 저장한다

## 가져다 쓰는 것 (components/, lib/)
- `lib/claude.ts`
- `lib/supabase/server.ts` (서비스 키용 함수 별도)
- `lib/types.ts`

## 다른 사람과의 약속 (연결 지점)
- 하연(온보딩): `user_works.rating`은 5 / 3 / 1 세 가지 값만 온다
- 남길(게시판): 글 · 댓글 내용을 매칭 분석에 쓴다 (서비스 안내 문구에 알릴 것)
- `app/match` 화면: `matches.created_at` 기준 가장 최근 오후 6시(KST) 이후 매칭만 보여 준다

## 이번 MVP에서 안 하는 것
- 채팅 내용 분석
- 실시간 매칭, 사용자가 직접 매칭 요청
- 매칭 품질 평가 · 피드백

## 완료 기준 (이렇게 되면 PR)
- `CRON_SECRET` 없이 부르면 401
- 올바른 헤더로 부르면 `matches`에 오늘 매칭이 생기고 `ai_summary`가 채워진다
- 기본 키를 일부러 틀리게 해도 백업 키로 동작한다
- 매칭된 사람에게 이메일이 간다
- `npm run build` 성공
