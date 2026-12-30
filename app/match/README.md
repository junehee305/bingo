# app/match — 담당: 준희 (확장)

## 한 줄 요약
매일 오후 6시(KST)에 AI가 골라 준 "오늘의 매칭" 상대를 카드로 보여 주고, AI가 던져 준 대화거리로 앱 내 채팅을 시작하게 한다.

## 화면/파일 구성 (주소 → 파일)
| 주소 | 파일 | 설명 |
|---|---|---|
| `/match` | `app/match/page.tsx` | 오늘의 매칭 카드 (보통 1개, 사람 수가 홀수인 날은 한 사람이 2개). 로그인 없이 열림: 매칭을 안 켰으면 소개 + "매칭 시작하기" |
| `/match/start` | `app/match/start/page.tsx`, `MatchSetupFlow.tsx` | 매칭 시작하기: 본 작품(목록) → 더 추가할 작품 → 취향 소개 → 휴대폰 인증 → 매칭 켜기. 앞의 세 단계는 건너뛸 수 있고, 인증은 필수(이미 했으면 없음) (12/28) |
| (준희 계정 전용) | `app/admin/matches/OwnerMatchTools.tsx`, `ownerActions.ts` | 테스트 도구: "다음 날 오후 6시로 넘기기", "전체 매칭 기록 삭제" (관리자 매칭 화면으로 옮김) |

매칭을 만드는 쪽은 [app/api/match/README.md](../api/match/README.md) 참고.

## 구현할 기능 (우선순위 순 체크리스트)
- [x] **목업 화면 먼저**: `lib/dummy.ts`의 `dummyMatches`로 카드 표시
- [x] 매칭 카드
  - [x] 상대 아이콘 + 닉네임 (누르면 `/profile/[상대 id]`)
  - [x] 연결된 작품: 표지 + 제목 (누르면 `/board/work/[workId]`)
  - [x] 매칭 종류는 보여 주지 않는다 (12/9 변경: "비슷하다더니 아니네"를 막으려고). 종류는 DB에 반응 분석용으로만 남긴다
  - [x] AI 대화거리 "이런 얘기는 어떤가요?" (`matches.ai_summary`)
  - ~~취향 매칭이면 겹치는 취향 태그~~ (12/12 태그를 없애서 뺐다. 대화거리가 대신 공통점을 짚어 준다)
  - [x] "대화하기" 버튼 (`components/ChatButton`, 그 매칭 id) → `/chat/[matchId]`
- [x] 오늘 매칭이 없으면 "오늘의 매칭을 준비 중이에요" 빈 상태
- [x] DB 연결 (`app/match/queries.ts`): `matches`에서 내가 `user_a` 또는 `user_b`이고 오늘 만든 것 조회
  - 상대 = 내가 아닌 쪽 (`user_a`가 나면 `user_b`)
  - "오늘" 기준은 가장 최근 오후 6시(KST)부터 (`lib/match/time.ts` `startOfMatchDayKST`)
- [x] 테스트 도구 (로컬 `npm run dev`에서만 보임, 배포 사이트와 같은 DB라 모든 사람에게 반영됨)
  - 다음 날 오후 6시로 넘기기: 모든 AI 매칭의 만든 시각을 하루 앞당기고 전체 매칭을 바로 돌린다
  - 전체 매칭 기록 삭제: 모든 사람의 AI 매칭과 그 채팅을 지운다 (프로필에서 연 대화는 남김)
- [x] 하단 탭(`components/BottomTab`)의 "매칭"과 연결
- [x] **매칭 참여 (12/28)**: `profiles.match_active`가 true인 사람만 오후 6시 매칭 대상 (`lib/match/daily.ts` loadPeople)
  - 로그인 안 함 · 매칭 안 켬 → 소개 + 예시 카드 + "매칭 시작하기" → (로그인 · 닉네임) → `/match/start`
  - 켠 직후 첫 매칭은 다음 오후 6시 ("오늘/내일 오후 6시에 도착해요")
  - 매칭 화면 맨 아래 "매칭 중지" → 확인 창 → `stopMatching` (`app/match/actions.ts`). 받은 매칭 · 채팅방은 그대로
  - 12/28 전에 온보딩을 끝낸 사람은 켜진 상태로 시작 (migration에서 일괄). 이 사람들은 인증 없이 켜져 있어서, 대화하기를 누를 때 채팅 인증 화면에서 인증한다
  - 휴대폰 인증 화면은 채팅 것(`app/chat/PhoneVerify.tsx`)을 `embedded` · `onVerified`로 가져다 쓴다. 게시판(글 · 댓글 · 좋아요)은 인증 없음

## 쓰는 데이터 (읽기 / 쓰기: 테이블.칸)
- 읽기:
  - `matches.id`, `matches.user_a`, `matches.user_b`, `matches.work_id`, `matches.match_type`, `matches.ai_summary`, `matches.created_at`
  - `profiles.id`, `profiles.nickname`, `profiles.avatar_url`, `profiles.preference` (상대)
  - `works.id`, `works.title`, `works.cover_url`
- 쓰기: 없음 (매칭은 `app/api/match`가 만든다). 테스트 도구만 서비스 키로 `matches`를 고치고 지운다
- DB 보안 규칙: `matches`는 당사자만 조회할 수 있다 (이미 schema.sql에 있음)

## 가져다 쓰는 것 (components/, lib/)
- `components/Avatar.tsx`, `components/WorkCover.tsx`, `components/ChatButton.tsx`
- `lib/supabase/server.ts`
- `lib/types.ts`, `lib/dummy.ts`

## 다른 사람과의 약속 (연결 지점)
- 하연(프로필): 상대 닉네임을 누르면 `/profile/[id]`로 보낸다
- 남길(게시판): 작품을 누르면 `/board/work/[workId]`로 보낸다

## 이번 MVP에서 안 하는 것
- 매칭 수락 · 거절, 지난 매칭 기록, 사용자가 직접 다른 사람 찾기 (12/9에 "다른 사람 찾기" 버튼 제거)
- `direct` 매칭 (프로필에서 대화 신청)

## 완료 기준 (이렇게 되면 PR)
- 목업 단계: `/match`에 더미 매칭 카드가 보이고 버튼 · 링크가 동작한다
- DB 단계: 오늘 만들어진 내 매칭만 보이고, 없으면 빈 상태 문구
- `npm run build` 성공
