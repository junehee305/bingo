# app/api/match — 담당: 준희 (확장)

## 한 줄 요약
하루 한 번 자동으로 실행되어, 사람들의 본 작품 · 평가 · 글 · 댓글을 Claude API로 분석해 매칭을 만들고 이메일로 알려 주는 서버 API.

## 화면/파일 구성 (주소 → 파일)
| 주소 | 파일 | 설명 |
|---|---|---|
| `GET /api/match` | `app/api/match/route.ts` | 매칭 실행 (Vercel Cron이 하루 1회 호출, 화면 없음) |
| (설정) | `vercel.json` | Cron 일정 (예: 매일 오전 9시 KST = `0 0 * * *` UTC) |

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
- [x] **후보 고르기**: 같은 작품을 본 두 사람 중
  - `different`: 평가가 다른 쌍 (예: 5와 1) → 다른 평가
  - `common`: 평가가 같은 쌍 → 같은 평가
  - 오늘 이미 매칭된 사람은 제외, 같은 쌍 반복 피하기 (최근 7일 안에 매칭된 쌍은 종류 무관 제외)
  - 한 사람당 하루 1개, 점수 높은 쌍부터 확정 (different 우선)
- [x] **비슷한 취향** (`taste`): 같이 본 작품이 없어 남은 사람끼리, 취향 카드의 겹치는 태그로 매칭 (`work_id` 없음)
  - 취향 카드: `taste_profiles` (`lib/match/taste.ts`). 소개글 · 평가 · 최근 글을 Claude가 태그 + 한 줄 요약으로 정리, 재료가 바뀐 사람만 다시 만든다
  - 점수는 항상 같은 평가(1점)보다 낮게 (최대 0.9) → 같이 본 작품이 있으면 그쪽이 우선
- [x] **Claude API**: 두 사람의 평가 · 글(또는 취향 요약)을 넘겨 "두 분은 ~" 한두 문장 요약 → `matches.ai_summary`
  - `lib/claude.ts` 사용 (기본 키 실패 시 백업 키로 자동 전환, 둘 다 실패하면 템플릿 문장)
  - 취향 카드는 5명씩 나눠 만들고, 실패하면 예전 카드를 쓰거나 건너뛴다
- [x] **저장**: `matches` (`user_a`, `user_b`, `work_id`, `match_type`, `ai_summary`)
- [ ] **이메일 알림**: 매칭된 두 사람에게 "오늘의 매칭이 도착했어요" + `/match` 링크
- [x] 결과 반환: `{ ok: true, created: 매칭 수 }`, 실패 시 `{ ok: false, error }` + 로그

### 정할 것 (준희)
- 이메일 발송 서비스 (예: Resend) → 패키지 설치 · 키 필요
- 이메일 주소 얻는 방법: `profiles`에 이메일 칸이 없으므로 서비스 키로 `auth.users`의 이메일을 조회
- 하루에 한 사람당 매칭 몇 개까지

## 쓰는 데이터 (읽기 / 쓰기: 테이블.칸)
- 읽기: `user_works.user_id`, `user_works.work_id`, `user_works.rating`, `posts.author_id`, `posts.work_id`, `posts.content`, `comments.author_id`, `comments.post_id`, `comments.content`, `profiles.id`, `profiles.nickname`, `works.title`
- 쓰기: `matches.user_a`, `matches.user_b`, `matches.work_id`, `matches.match_type`, `matches.ai_summary`
- `matches` 보안 규칙은 "당사자만 생성"이라, 이 API는 서비스 키(`SUPABASE_SERVICE_ROLE_KEY`, 서버 전용)로 저장한다

## 가져다 쓰는 것 (components/, lib/)
- `lib/claude.ts`
- `lib/supabase/server.ts` (서비스 키용 함수 별도)
- `lib/types.ts`

## 다른 사람과의 약속 (연결 지점)
- 하연(온보딩): `user_works.rating`은 5 / 3 / 1 세 가지 값만 온다
- 남길(게시판): 글 · 댓글 내용을 매칭 분석에 쓴다 (서비스 안내 문구에 알릴 것)
- `app/match` 화면: `matches.created_at` 기준 "오늘(KST)" 매칭만 보여 준다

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
