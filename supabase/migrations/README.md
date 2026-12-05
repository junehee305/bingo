# supabase/migrations — 담당: 누구나

## 한 줄 요약
DB를 바꿀 때마다(칸 추가, 새 테이블) 그 SQL을 새 파일로 남기는 곳. 처음 전체 구조는 `supabase/schema.sql`(준희)에 있다.

## 화면/파일 구성 (주소 → 파일)
| 파일 | 설명 |
|---|---|
| `supabase/schema.sql` | 처음 전체 DB 구조 (준희만 수정) |
| `supabase/migrations/날짜_이름_내용.sql` | 바꿀 때마다 새 파일 하나 |

파일 이름 예시:
- `20261203_namgil_add_post_like_count.sql`
- `20261204_hayeon_create_work_tags.sql`

## 구현할 기능 (우선순위 순 체크리스트)
DB를 바꿀 때마다 이 순서로:
- [ ] `supabase/schema.sql`과 이 폴더의 모든 파일을 읽고 지금 DB 구조를 파악한다
- [ ] 비슷한 칸 · 테이블이 이미 있는지 확인한다 (있으면 그걸 쓴다)
- [ ] 새 파일을 만든다: `supabase/migrations/날짜_이름_내용.sql`
- [ ] 이름은 영어 소문자 + 언더바 (예: `like_count`, `post_likes`)
- [ ] **새 테이블이면** 같은 파일 안에 반드시:
  1. `alter table ... enable row level security;`
  2. 기본 정책: 로그인 사용자는 조회 가능, 생성 · 수정 · 삭제는 본인 데이터만
  3. 다른 테이블을 가리키는 칸에는 외래 키(`references`)
- [ ] Supabase 대시보드 > SQL Editor에서 그 SQL을 직접 실행한다 (팀원 모두 초대되어 있음, 준희 승인 불필요)
- [ ] Table Editor에서 확인한다: 칸 · 테이블이 생겼는지, 새 테이블이면 RLS 켜짐(🔒) · 정책 있음
- [ ] 개발 톡방에 공지한다:
  - 칸: `📌 DB 추가: 테이블.칸이름 - 용도 - 타입`
  - 테이블: `📌 새 테이블: 테이블이름 - 용도 - 주요 칸 / RLS 켜짐 확인`
- [ ] 준희에게 `lib/types.ts`, `lib/dummy.ts`에도 칸 추가를 요청한다

## 쓰는 데이터 (읽기 / 쓰기: 테이블.칸)
- 현재 테이블: `profiles`, `works`, `user_works`, `posts`, `comments`, `matches`, `messages`(앱 내 채팅), `events`(MVP 미사용)

## 가져다 쓰는 것 (components/, lib/)
- 없음

## 다른 사람과의 약속 (연결 지점)
- 마이그레이션 파일은 Git에 올리고 PR에 포함한다
- 마이그레이션 SQL은 그 칸 · 테이블을 쓰는 코드를 main에 합치기 전에 실행한다 (먼저 합치면 다른 사람 화면이 깨진다)

## 이번 MVP에서 안 하는 것 (하지 말 것)
- 칸 이름 변경 · 삭제, 테이블 삭제 → 필요하면 준희에게 요청 (보안 규칙 수정은 CLAUDE.md DB 규칙대로 각자 가능)
- Supabase CLI로 자동 적용 (대시보드에서 직접 실행)

## 완료 기준 (이렇게 되면 PR)
- 마이그레이션 파일이 이 폴더에 있고, 대시보드에서 실행해 오류가 없다
- 톡방 공지를 했다
- 그 칸 · 테이블을 쓰는 화면이 동작한다
