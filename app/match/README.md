# app/match — 담당: 준희 (확장)

## 한 줄 요약
하루 한 번 AI가 골라 준 "오늘의 매칭" 상대를 카드로 보여 주고, 오픈채팅으로 대화를 시작하게 한다.

## 화면/파일 구성 (주소 → 파일)
| 주소 | 파일 | 설명 |
|---|---|---|
| `/match` | `app/match/page.tsx` | 오늘의 매칭 카드 목록 |

매칭을 만드는 쪽은 [app/api/match/README.md](../api/match/README.md) 참고.

## 구현할 기능 (우선순위 순 체크리스트)
- [ ] **목업 화면 먼저**: `lib/dummy.ts`의 `dummyMatches`로 카드 표시
- [ ] 매칭 카드
  - [ ] 상대 아이콘 + 닉네임 (누르면 `/profile/[상대 id]`)
  - [ ] 연결된 작품: 표지 + 제목 (누르면 `/board/work/[workId]`)
  - [ ] 매칭 종류 표시: `common` 같은 관점 / `different` 다른 관점
  - [ ] AI 요약 (`matches.ai_summary`)
  - [ ] "대화하기" 버튼 (`components/OpenChatButton`, 상대 `openchat_url`)
- [ ] 오늘 매칭이 없으면 "오늘의 매칭을 준비 중이에요" 빈 상태
- [ ] DB 연결: `matches`에서 내가 `user_a` 또는 `user_b`이고 오늘 만든 것 조회
  - 상대 = 내가 아닌 쪽 (`user_a`가 나면 `user_b`)
  - "오늘" 기준은 한국 시간(KST) 0시~24시
- [ ] 하단 탭(`components/BottomTab`)의 "매칭"과 연결

## 쓰는 데이터 (읽기 / 쓰기: 테이블.칸)
- 읽기:
  - `matches.id`, `matches.user_a`, `matches.user_b`, `matches.work_id`, `matches.match_type`, `matches.ai_summary`, `matches.created_at`
  - `profiles.id`, `profiles.nickname`, `profiles.avatar_url`, `profiles.openchat_url` (상대)
  - `works.id`, `works.title`, `works.cover_url`
- 쓰기: 없음 (매칭은 `app/api/match`가 만든다)
- DB 보안 규칙: `matches`는 당사자만 조회할 수 있다 (이미 schema.sql에 있음)

## 가져다 쓰는 것 (components/, lib/)
- `components/Avatar.tsx`, `components/WorkCover.tsx`, `components/OpenChatButton.tsx`
- `lib/supabase/server.ts`
- `lib/types.ts`, `lib/dummy.ts`

## 다른 사람과의 약속 (연결 지점)
- 하연(프로필): 상대 닉네임을 누르면 `/profile/[id]`로 보낸다
- 남길(게시판): 작품을 누르면 `/board/work/[workId]`로 보낸다

## 이번 MVP에서 안 하는 것
- 앱 내 채팅 (`messages` 테이블은 있지만 쓰지 않음, 대화는 오픈채팅)
- 매칭 수락 · 거절, 지난 매칭 기록
- `direct` 매칭 (프로필에서 대화 신청)

## 완료 기준 (이렇게 되면 PR)
- 목업 단계: `/match`에 더미 매칭 카드가 보이고 버튼 · 링크가 동작한다
- DB 단계: 오늘 만들어진 내 매칭만 보이고, 없으면 빈 상태 문구
- `npm run build` 성공
