# components — 담당: 준희 (WorkSearch.tsx만 하연)

## 한 줄 요약 
여러 화면에서 같이 쓰는 화면 조각 모음. 누구나 수정할 수 있다. 기존 동작을 바꿨으면 쓰는 화면이 깨지지 않는지 확인하고, PR 본문 "팀원 참고"에 적는다.

## 화면/파일 구성 (주소 → 파일)
| 파일 | 담당 | 쓰는 곳 |
|---|---|---|
| `components/BottomTab.tsx` | 준희 | `app/layout.tsx` (모든 화면 아래) |
| `components/PostCard.tsx` | 준희 | 게시판, 작품별 게시판, 프로필 |
| `components/WorkCover.tsx` | 준희 | 게시판, 프로필, 온보딩, 매칭 |
| `components/Avatar.tsx` | 준희 | 게시판, 프로필, 매칭 |
| `components/ChatButton.tsx` | 준희 | 프로필, 매칭 |
| `components/BackHeader.tsx` | 준희 | 상세 화면 위쪽 ← 뒤로 막대 |
| `components/LogoutButton.tsx` | 준희 | 내 프로필 (누르면 로그아웃 → `/login`) |
| `components/WorkSearch.tsx` | **하연** | 온보딩, 새 글 쓰기 |
| `components/GoogleLoginButton.tsx` | **하연** | 로그인 화면 (이미 끼워져 있음, 지금은 빈 자리) |
| `components/DevPresence.tsx` | 준희 | `app/layout.tsx` (npm run dev에서만, 오른쪽 아래 "개발 중 팀원" 배지 · 🟢 10분 안에 로컬호스트를 켰거나 파일 수정 / 🟡 자리 비움 · 이름 아래 ○분 전 파일 수정 · 작업 중인 파일 ○개 보기, 파일마다 로컬 수정 · 커밋함 · 푸시함 표시) |

(WorkSearch는 아직 파일 없음. GoogleLoginButton은 빈 자리만 있음. 아래 명세대로 만든다.)

## 구현할 기능 (우선순위 순 체크리스트)
### 준희
- [x] **Avatar** — props: `{ src?: string | null, size?: number, href?: string }`
  - 우선 기본 아이콘 하나로 통일 (`src`는 나중에 사용), `href`가 있으면 눌러서 이동 (예: `/profile/[id]`)
- [x] **WorkCover** — props: `{ work: Work, size?: 'sm' | 'md' | 'lg', href?: string }`
  - `cover_url`이 없으면 제목 글자로 된 기본 표지, 책 · 영화 표지 비율 통일
- [x] **PostCard** — props: `{ post: PostWithRelations }` (`Post` + `author` + `work` + `comment_count`, lib/types.ts)
  - 작성자 Avatar(→ `/profile/[author_id]`) · 닉네임 · 작품 제목/표지(→ `/board/work/[work_id]`) · 본문 미리보기(3줄) · 작성 시간
  - 카드 본문 누르면 `/board/[id]`
- [x] **ChatButton** — props: `{ matchId: string, label?: string }`
  - 누르면 앱 내 대화창 `/chat/[matchId]`로 이동
- [x] **BackHeader** — props: `{ title?: string }` — ← 뒤로 가기(기록 없으면 홈) + 제목
- [x] **BottomTab** — 홈(`/`) / 게시판(`/board`) / 매칭(`/match`) / 채팅(`/chat`) / 프로필(`/profile`)
  - 지금 주소의 탭 강조 (`usePathname`), `/login`, `/onboarding`에서는 숨김

### 하연
- [ ] **WorkSearch** — props: `{ onSelect: (work: Work) => void, type?: 'book' | 'movie' }`
  - [ ] 검색창 + 책 / 영화·드라마 선택
  - [ ] 입력 후 `/api/search?q=…&type=…` 호출 (타자 칠 때마다 부르지 않게 잠깐 기다렸다 호출)
  - [ ] 결과 목록: 표지 · 제목 · 저자/감독, 불러오는 중 · 결과 없음 표시
  - [ ] TMDB 출처 표기 (영화·드라마 결과일 때)
  - [ ] 고르면 `works`에 저장:
    - `(source, external_id)`로 이미 있으면 기존 `id` 사용
    - 없으면 새로 저장 (`title`, `creator`, `type`, `cover_url`, `source`, `external_id`)
    - 예: `upsert(..., { onConflict: 'source,external_id', ignoreDuplicates: true })` 후 `select`로 id 조회
  - [ ] 저장된 `Work`(`{ id, title, creator, type, cover_url }`)를 `onSelect`로 넘김

## 쓰는 데이터 (읽기 / 쓰기: 테이블.칸)
- 준희 컴포넌트: DB를 직접 읽지 않는다. 화면에서 데이터를 받아서(props) 보여 주기만 한다
- WorkSearch: 읽기 · 쓰기 `works.id`, `works.title`, `works.creator`, `works.type`, `works.cover_url`, `works.source`, `works.external_id`

## 가져다 쓰는 것 (components/, lib/)
- `lib/types.ts` — `Work`, `Post`, `Profile`, `SearchResult`
- `lib/supabase/client.ts` — WorkSearch 저장

## 다른 사람과의 약속 (연결 지점)
- 공통 작품 모양: `Work = { id, title, creator, type, cover_url }` — WorkSearch와 `lib/dummy.ts`가 똑같은 모양을 넘긴다
- 남길: 지금은 더미 작품 목록 → WorkSearch 완성 후 `<WorkSearch onSelect={...} />`로 교체
- props를 바꿔야 하면 쓰는 사람에게 먼저 알린다 (개발 톡방)

## 이번 MVP에서 안 하는 것
- 디자인 시스템 · 다크 모드
- 프로필 사진 업로드 (Avatar는 아이콘 하나)

## 완료 기준 (이렇게 되면 PR)
- 각 컴포넌트를 더미 데이터로 화면에 띄워 모양 · 이동이 맞다
- WorkSearch: 검색 → 선택 → `works`에 한 번만 저장되고 `onSelect`로 `Work`가 넘어온다 (같은 작품을 다시 골라도 중복 저장 안 됨)
- `npm run build` 성공
