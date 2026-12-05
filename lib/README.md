# lib — 담당: 준희

## 한 줄 요약
Supabase 연결, 공통 타입, 더미 데이터, Claude 호출처럼 화면이 아닌 공통 코드 모음. 다른 사람은 import해서 쓰기만 한다.

## 화면/파일 구성 (주소 → 파일)
| 파일 | 설명 |
|---|---|
| `lib/supabase/client.ts` | 브라우저(`'use client'` 화면)에서 쓰는 Supabase 연결 |
| `lib/supabase/server.ts` | 서버(page.tsx, route.ts, proxy.ts)에서 쓰는 Supabase 연결 (로그인 쿠키 읽기) + 서비스 키용 함수 |
| `lib/types.ts` | `Work`, `Profile`, `Post`, `Comment` 등 타입 (DB 칸 이름 그대로) |
| `lib/dummy.ts` | DB 연결 전 화면용 더미 데이터 |
| `lib/claude.ts` | Anthropic(Claude) API 호출 + 백업 키 자동 전환 (서버 전용) |

(claude.ts는 아직 파일 없음)

## 구현할 기능 (우선순위 순 체크리스트)
- [x] **types.ts** (가장 먼저, 다른 사람이 바로 쓸 수 있게)
  ```ts
  type WorkType = 'book' | 'movie' | 'drama' | 'musical' | 'etc'
  type Work = { id: string; title: string; creator: string | null; type: WorkType; cover_url: string | null }
  type Profile = { id: string; nickname: string | null; avatar_url: string | null; preference: string | null; openchat_url: string | null; onboarded: boolean }
  type UserWork = { user_id: string; work_id: string; rating: 1 | 3 | 5 | null }
  type Post = { id: string; author_id: string; work_id: string | null; content: string; created_at: string }
  type Comment = { id: string; post_id: string; author_id: string; content: string; created_at: string }
  type Match = { id: string; user_a: string; user_b: string; work_id: string | null; match_type: 'common' | 'different' | 'direct'; ai_summary: string | null; created_at: string }
  type SearchResult = { source: 'kakao' | 'tmdb'; external_id: string; title: string; creator: string | null; type: WorkType; cover_url: string | null }
  ```
- [x] **dummy.ts** (seed.sql과 같은 id·내용, 피드용 `getDummyFeed()` 포함) (types.ts 바로 다음)
  - `dummyProfiles` 3명 (닉네임 · 소개글)
  - `dummyWorks` 5개 (책 · 영화 · 드라마 섞어서, 표지 없는 것 1개)
  - `dummyUserWorks` (프로필 본 작품 탭용, 평가 5 / 3 / 1 / 없음 섞어서)
  - `dummyPosts` 5개 (같은 작품 글 2개 이상 → 작품별 게시판 확인용)
  - `dummyComments` 몇 개 (여러 사람)
  - `dummyMatches` 1~2개 (매칭 목업용)
  - `dummyMessages` (대화창 목업용, 매칭 하나에 몇 개)
  - id는 고정된 uuid 모양 문자열, 칸 이름은 DB와 똑같이
- [x] **supabase/client.ts, supabase/server.ts, supabase/proxy.ts** (+ 루트 `proxy.ts`: 요청마다 로그인 세션 갱신)
  - 패키지: `@supabase/supabase-js`, `@supabase/ssr` (설치 완료)
  - 환경 변수: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (둘 다 브라우저에 보여도 되는 값, 견본은 `.env.example`)
  - 브라우저: `const supabase = createClient()` (`@/lib/supabase/client`)
  - 서버: `const supabase = await createClient()` (`@/lib/supabase/server`) — 화면에서 쓰면 그 부분을 `<Suspense>`로 감싼다 (cacheComponents 규칙)
- [ ] 서비스 키(`SUPABASE_SERVICE_ROLE_KEY`, 서버 전용) 연결 함수 — AI 매칭 만들 때
- [ ] 로그인 사용자 확인 함수 (예: 현재 사용자 id 반환)
- [ ] **claude.ts** (확장, 매칭 만들 때)
  - 패키지 필요: `@anthropic-ai/sdk`
  - 환경 변수: `ANTHROPIC_API_KEY`, `ANTHROPIC_API_KEY_BACKUP`
  - 기본 키로 호출 → 키 오류 · 사용량 초과 · 서버 오류면 백업 키로 한 번 더
  - 서버 코드(app/api)에서만 import

## 쓰는 데이터 (읽기 / 쓰기: 테이블.칸)
- `types.ts`, `dummy.ts`의 칸 이름은 `supabase/schema.sql`과 같아야 한다. DB 칸을 추가하면 타입 · 더미도 같이 고친다
- MVP에서 안 쓰는 칸 · 테이블(`profiles.bio`, `profiles.openchat_url`, `posts.has_spoiler`, `events`)은 타입에서 빼도 된다

## 가져다 쓰는 것 (components/, lib/)
- 없음 (lib이 가장 아래층)

## 다른 사람과의 약속 (연결 지점)
- 모든 사람: DB 연결 전에는 `lib/dummy.ts`로 화면을 만들고, DB를 연결할 때는 더미를 Supabase 조회로 바꾸기만 한다. 데이터 모양을 바꾸지 않는다
- 공통 작품 모양: `Work = { id, title, creator, type, cover_url }`
- 누구나 수정할 수 있다. 바꿨으면 PR 본문 "팀원 참고"에 적는다

## 이번 MVP에서 안 하는 것
- DB 타입 자동 생성 (`supabase gen types`) — 나중에 바꿀 수 있음
- 공통 날짜 · 문자열 함수 (필요해지면 추가)

## 완료 기준 (이렇게 되면 PR)
- `types.ts`, `dummy.ts`만으로 다른 사람이 화면을 만들 수 있다 (이 둘은 먼저 PR)
- 테스트 계정으로 로그인한 상태에서 서버 · 브라우저 양쪽에서 Supabase 조회가 된다
- `npm run build` 성공
