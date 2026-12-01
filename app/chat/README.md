# app/chat — 담당: 준희

## 한 줄 요약
매칭된 두 사람(또는 프로필에서 대화를 건 사람)이 앱 안에서 메시지를 주고받는 대화창.

## 화면/파일 구성 (주소 → 파일)
| 주소 | 파일 | 설명 |
|---|---|---|
| `/chat/[matchId]` | `app/chat/[matchId]/page.tsx` + `ChatRoom.tsx` | 대화창 (매칭 하나 = 대화방 하나) |
| `/chat` | `app/chat/page.tsx` (아직 없음) | 내 대화 목록 |

- 이 Next.js 버전에서는 `params`를 `await`로 받고, 그 부분을 `<Suspense>`로 감싼다 (cacheComponents 규칙)
- 대화창에서는 하단 탭을 숨긴다 (`components/BottomTab`의 `HIDDEN_ON`)

## 구현할 기능 (우선순위 순 체크리스트)
- [x] **목업 대화창**: 더미 메시지(`lib/dummy.ts`) + 입력하면 화면에만 붙기
  - 위쪽: ← 뒤로 · 상대 닉네임 / 매칭 종류 · 연결된 작품
  - 내 메시지 오른쪽, 상대 메시지 왼쪽, 시간 표시, 새 메시지 오면 맨 아래로
  - 빈 대화방: "첫 인사를 건네 보세요" + 작품 이야기 제안
- [ ] **DB 연결: 메시지 불러오기** — `messages where match_id` 오래된 순, 최근 50개
- [ ] **보내기** — `messages` insert (`match_id`, `sender_id` = 나, `content` 1~2000자), 실패 시 다시 보내기 표시
- [ ] **실시간 받기** — Supabase Realtime으로 `messages` insert 구독 (`match_id` 필터), 나갈 때 구독 해제
- [ ] **프로필에서 대화 시작** — 두 사람 사이 매칭이 없으면 `matches`에 `match_type = 'direct'` 행을 만들고 그 id로 이동 (이미 있으면 그 방)
- [ ] **권한** — 내가 `user_a`도 `user_b`도 아닌 대화방이면 `notFound()` (DB 보안 규칙이 막아 주지만 화면도 처리)
- [ ] **대화 목록 `/chat`** — 내 매칭들 + 상대 · 마지막 메시지 · 시간, 최근 대화 순 (어디서 들어갈지: 매칭 탭 위쪽 또는 프로필)
- [ ] (나중에) 안 읽은 메시지 수, 이전 메시지 더 불러오기

## 쓰는 데이터 (읽기 / 쓰기: 테이블.칸)
- 읽기:
  - `matches.id`, `matches.user_a`, `matches.user_b`, `matches.work_id`, `matches.match_type`
  - `profiles.id`, `profiles.nickname`, `profiles.avatar_url` (상대)
  - `works.id`, `works.title`, `works.cover_url` (연결된 작품)
  - `messages.id`, `messages.match_id`, `messages.sender_id`, `messages.content`, `messages.created_at`
- 쓰기:
  - `messages.match_id`, `messages.sender_id`, `messages.content`
  - `matches.user_a`, `matches.user_b`, `matches.match_type = 'direct'` (프로필에서 대화 시작할 때)
- DB는 이미 준비됨 (`supabase/schema.sql`): `messages` 테이블, 실시간 켜기(`supabase_realtime`), 보안 규칙(대화 당사자만 조회 · 전송, 본인이 포함된 매칭만 생성)

## 가져다 쓰는 것 (components/, lib/)
- `components/BackHeader.tsx`, `components/Avatar.tsx`, `components/WorkCover.tsx`
- `lib/supabase/client.ts` (보내기 · 실시간), `lib/supabase/server.ts` (처음 불러오기)
- `lib/types.ts` — `Message`, `Match`, `Profile`, `Work`
- `lib/dummy.ts` — `dummyMessages`, `getDummyChat`, `getDummyChatIdWith`

## 다른 사람과의 약속 (연결 지점)
- 대화하기 버튼은 `components/ChatButton`(`matchId`)을 쓴다. 대화창 주소 `/chat/[matchId]`는 바꾸지 않는다
- 하연(프로필): 다른 사람 프로필의 대화하기 → 둘 사이 매칭 id (없으면 direct 매칭 생성)
- 준희(매칭): 매칭 카드의 대화하기 → 그 매칭 id
- `profiles.openchat_url`(카카오 오픈채팅)은 더 이상 쓰지 않는다
- AI 매칭(`app/api/match`)은 채팅 내용을 읽지 않는다

## 이번 MVP에서 안 하는 것
- 사진 · 파일 보내기, 이모지 반응, 메시지 수정 · 삭제
- 단체 대화방
- 푸시 알림 (이메일 알림은 매칭 도착 때만)
- 차단 · 신고 (필요해지면 추가)

## 완료 기준 (이렇게 되면 PR)
- 두 테스트 계정으로 각각 로그인해서 같은 대화방에 들어가면, 한쪽이 보낸 메시지가 다른 쪽에 새로고침 없이 나타난다
- 새로고침해도 메시지가 남아 있다
- 대화 당사자가 아닌 계정은 그 대화방을 볼 수 없다
- 프로필에서 대화하기를 누르면 대화방이 하나만 생긴다 (두 번 눌러도 중복 생성 안 됨)
- `npm run build` 성공
