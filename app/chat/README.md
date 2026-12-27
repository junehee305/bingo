# app/chat — 담당: 남길

## 한 줄 요약
내 채팅 목록 → 채팅방에서 매칭된 두 사람(또는 프로필에서 대화를 건 사람)이 실시간으로 메시지를 주고받는다.

## 화면/파일 구성 (주소 → 파일)
| 주소 | 파일 | 설명 |
|---|---|---|
| `/chat/[matchId]` | `app/chat/[matchId]/page.tsx` + `ChatRoom.tsx` | 대화창 (매칭 하나 = 대화방 하나) |
| `/chat` | `app/chat/page.tsx` | 내 채팅 목록 (하단 탭 "채팅") |
| `/chat/blocked` | `app/chat/blocked/page.tsx` | 차단한 채팅방 (채팅 목록 ⋮ > 차단한 채팅방) |

- 이 Next.js 버전에서는 `params`를 `await`로 받고, 그 부분을 `<Suspense>`로 감싼다 (cacheComponents 규칙)
- 채팅 목록(`/chat`)에서는 하단 탭이 보이고, 채팅방(`/chat/…`)에서는 숨긴다 (`components/BottomTab`의 `HIDDEN_ON`)

## 구현할 기능 (우선순위 순 체크리스트)
- [x] **목업 대화창**: 더미 메시지(`lib/dummy.ts`) + 입력하면 화면에만 붙기
  - 위쪽: ← 뒤로 · 상대 닉네임 / 매칭 종류 · 연결된 작품
  - 내 메시지 오른쪽, 상대 메시지 왼쪽, 시간 표시, 새 메시지 오면 맨 아래로
  - 빈 대화방: "첫 인사를 건네 보세요" + 작품 이야기 제안
- [x] **목업 채팅 목록 `/chat`** (하단 탭 "채팅"): 상대 · 매칭 종류 · 작품 · 마지막 메시지 · 시간, 최근 대화 순, 빈 상태
- [x] **채팅 목록 DB 연결** — 내가 `user_a` 또는 `user_b`인 `matches` + 방마다 마지막 `messages`
  - (정함) 메시지가 없는 방은 목록에서 숨긴다
  - (추가) 새 메시지가 오면 목록이 실시간으로 다시 정렬된다 (새로고침 없이)
- [x] **DB 연결: 메시지 불러오기** — `messages where match_id` 오래된 순, 최근 50개
  - (추가) 날이 바뀌는 곳마다 날짜 구분선
- [x] **보내기** — `messages` insert (`match_id`, `sender_id` = 나, `content` 1~2000자), 실패 시 다시 보내기 표시
- [x] **실시간 받기** — Supabase Realtime으로 `messages` insert 구독 (`match_id` 필터), 나갈 때 구독 해제
  - (추가) 다른 화면에 갔다 돌아오면 자리를 비운 사이 온 메시지도 채운다 (Next.js가 화면을 숨겨 보관하므로)
- [x] **프로필에서 대화 시작** — 두 사람 사이 매칭이 없으면 `matches`에 `match_type = 'direct'` 행을 만들고 그 id로 이동 (이미 있으면 그 방)
  - (정함) "프로필에서 대화" 방은 두 사람당 하나 (작품 없음). AI 매칭 방(common · different)과는 따로. 주소 `/chat/direct-상대id`로 들어오면 그 방으로 보내고, 없으면 만든다
- [x] **권한** — 내가 `user_a`도 `user_b`도 아닌 대화방이면 `notFound()` (DB 보안 규칙이 막아 주지만 화면도 처리)
- [x] (추가) **오류 화면** `app/chat/error.tsx` — 불러오기 실패 시 안내 + 다시 시도 + 채팅 목록(목록이면 홈)으로
- [x] (추가) **사용자 차단** — 상대 몰래 차단 (`user_blocks`, `supabase/migrations/20261210_namgil_user_blocks.sql`)
  - 채팅방 · 다른 사람 프로필 오른쪽 위 ⋮: 차단하기(빨강) / 차단 해제. 둘 다 확인 창 (`BlockMenu.tsx`, `MoreMenu.tsx`)
  - 차단하면: 상대가 차단 중에 보낸 메시지가 나에게 안 보임 (DB 보안 규칙이 처음 불러오기 · 실시간 모두에서 뺌, 해제 후에도 안 보임). 상대는 평소처럼 보내지고 차단 여부를 알 수 없음
  - 차단한 사람과의 방은 채팅 목록에서 숨김 → 채팅 목록 ⋮ > 차단한 채팅방에서 봄. 차단한 방은 입력칸 대신 "차단한 사용자예요" 안내
  - 매일 매칭에서 차단 관계인 두 사람은 짝짓지 않음 (`lib/match/daily.ts`, `engine.ts`)
  - (안 함) 게시판 글 · 댓글 숨기기, 채팅방 나가기, 오늘 이미 나온 매칭 카드 숨기기
- [x] **새 메시지 이메일 알림** (준희, 12/12: `lib/notifications/chatMail.ts`, `sendMessage`에서 `after()`로 호출) — "○○님이 채팅을 보냈어요" + 메시지 앞부분 + 채팅방 링크. 상대가 지금 그 방 화면을 보고 있으면(실시간 presence) 보내지 않고, 아니면 이번 턴 첫 메시지에만 보낸다(상대가 읽기 전까지 방마다 1통)
- [x] **휴대폰 인증** — 채팅(목록 · 채팅방 · 차단한 채팅방)을 처음 열면 문자 인증 화면이 먼저 나온다 (`PhoneVerify.tsx`, `phoneActions.ts`, `phone.ts`)
  - 번호 · 인증 여부는 Supabase 로그인 계정(`auth.users.phone`, `phone_confirmed_at`)에만 저장. 번호 하나당 계정 하나
  - 인증 안 한 사람은 DB 보안 규칙이 메시지 읽기 · 보내기를 막는다 (`20261227_namgil_phone_verify_2_rls.sql`). 새 채팅 메일에도 내용이 빠진다
  - Supabase 설정: Authentication > Phone 켜기, **Enable phone confirmations 켜기**(끄면 문자 없이 바로 인증됨), 제공자는 Twilio (Twilio Verify 아님)
- [ ] (나중에) 안 읽은 메시지 수, 이전 메시지 더 불러오기

## 쓰는 데이터 (읽기 / 쓰기: 테이블.칸)
- 읽기:
  - `matches.id`, `matches.user_a`, `matches.user_b`, `matches.work_id`, `matches.match_type`
  - `profiles.id`, `profiles.nickname`, `profiles.avatar_url` (상대)
  - `works.id`, `works.title`, `works.cover_url` (연결된 작품)
  - `messages.id`, `messages.match_id`, `messages.sender_id`, `messages.content`, `messages.created_at`
  - `user_blocks.blocked_id`, `user_blocks.unblocked_at` (내가 차단 중인 사람. 본인 기록만 보임)
- 쓰기:
  - `messages.match_id`, `messages.sender_id`, `messages.content`
  - `user_blocks.blocker_id`, `user_blocks.blocked_id` (차단), `user_blocks.unblocked_at` (차단 해제)
  - `matches.user_a`, `matches.user_b`, `matches.match_type = 'direct'` (프로필에서 대화 시작할 때)
- DB는 이미 준비됨 (`supabase/schema.sql`): `messages` 테이블, 실시간 켜기(`supabase_realtime`), 보안 규칙(대화 당사자만 조회 · 전송, 본인이 포함된 매칭만 생성)

## 가져다 쓰는 것 (components/, lib/)
- `components/BackHeader.tsx`, `components/Avatar.tsx`, `components/WorkCover.tsx`
- `lib/supabase/client.ts` (보내기 · 실시간), `lib/supabase/server.ts` (처음 불러오기)
- `lib/types.ts` — `Message`, `Match`, `Profile`, `Work`
- `lib/dummy.ts` — `dummyMessages`, `getDummyChat`, `getDummyChatList`, `getDummyChatIdWith`

## 다른 사람과의 약속 (연결 지점)
- 대화하기 버튼은 `components/ChatButton`(`matchId`)을 쓴다. 대화창 주소 `/chat/[matchId]`는 바꾸지 않는다
- 하연(프로필): 다른 사람 프로필의 대화하기 → 둘 사이 매칭 id (없으면 direct 매칭 생성)
- 준희(매칭): 매칭 카드의 대화하기 → 그 매칭 id
- 준희(채팅 푸시 알림): 새 메시지 푸시 알림은 준희가 맡는다. 이메일 알림과 같은 "새 메시지" 시점을 쓰므로 어디서 알림을 보낼지(예: DB 트리거 / API) 함께 정한다
- `components/ChatButton`, `components/BackHeader`는 준희가 만든 공용 컴포넌트 — 직접 수정 가능 (바꾸면 PR "팀원 참고"에 적기)
- `profiles.openchat_url`(카카오 오픈채팅)은 더 이상 쓰지 않는다
- AI 매칭(`app/api/match`)은 채팅 내용을 읽지 않는다

## 이번 MVP에서 안 하는 것
- 사진 · 파일 보내기, 이모지 반응, 메시지 수정 · 삭제
- 단체 대화방
- 신고, 채팅방 나가기

## 완료 기준 (이렇게 되면 PR)
- 두 테스트 계정으로 각각 로그인해서 같은 대화방에 들어가면, 한쪽이 보낸 메시지가 다른 쪽에 새로고침 없이 나타난다
- 새로고침해도 메시지가 남아 있다
- 대화 당사자가 아닌 계정은 그 대화방을 볼 수 없다
- 프로필에서 대화하기를 누르면 대화방이 하나만 생긴다 (두 번 눌러도 중복 생성 안 됨)
- `npm run build` 성공
