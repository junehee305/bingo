# app/profile — 담당: 하연

## 한 줄 요약
사람의 닉네임 · 취향 소개글 · 본 작품 · 쓴 글을 보여 주는 프로필. 내 프로필이면 수정, 다른 사람이면 "대화하기".

## 화면/파일 구성 (주소 → 파일)
| 주소 | 파일 | 설명 |
|---|---|---|
| `/profile` | `app/profile/page.tsx` | 내 프로필. `/profile/[내 id]`와 같은 화면 (내 id로 이동시키거나 같은 컴포넌트 사용) |
| `/profile/[id]` | `app/profile/[id]/page.tsx` | 그 사람의 프로필 |

- 이 Next.js 버전에서는 `params`를 `await`로 받는다: `const { id } = await params`
- 두 화면이 같은 내용을 보여 주므로 이 폴더 안에 공용 컴포넌트(예: `app/profile/ProfileView.tsx`)를 만들어 함께 쓴다.

## 구현할 기능 (우선순위 순 체크리스트)
- [ ] **윗부분**: 프로필 아이콘(`components/Avatar`, 우선 하나로 통일) + 닉네임 + 취향 소개글(`preference`)
- [ ] 없는 id면 "사용자를 찾을 수 없어요" (Next.js `notFound()`)
- [ ] **다른 사람 프로필**: "대화하기" 버튼 (`components/OpenChatButton`, `openchat_url` 없으면 비활성)
- [ ] **내 프로필**: "프로필 수정" → 닉네임 · 소개글 · 오픈채팅 링크 수정
  - [ ] 닉네임 중복 확인 (온보딩과 같은 규칙)
  - [ ] 오픈채팅 링크 `https://open.kakao.com/` 확인 (온보딩과 같은 규칙)
- [ ] **본 작품**: 책 / 영화·드라마 탭
  - 책 탭: `works.type = 'book'`
  - 영화·드라마 탭: `works.type`이 `'movie'` 또는 `'drama'`
  - [ ] 표지 격자 (`components/WorkCover`) + 평가 표시 (5 좋았다 / 3 그저 그랬다 / 1 별로였다 / 없으면 표시 안 함)
  - [ ] 작품 누르면 `/board/work/[workId]` (남길의 작품별 게시판)
  - [ ] 본 작품이 없으면 빈 상태 문구
- [ ] **쓴 글**: 아래로 스크롤하면 이 사람이 쓴 글 최신순 (`components/PostCard`), 누르면 `/board/[postId]`
  - 처음엔 20개, 더 보기는 나중에
- [ ] 내 프로필에서 로그아웃 버튼 (준희가 만드는 로그아웃 함수 사용)

## 쓰는 데이터 (읽기 / 쓰기: 테이블.칸)
- 읽기:
  - `profiles.id`, `profiles.nickname`, `profiles.avatar_url`, `profiles.preference`, `profiles.openchat_url`
  - `user_works.user_id`, `user_works.work_id`, `user_works.rating` + `works.id`, `works.title`, `works.creator`, `works.type`, `works.cover_url`
  - `posts.id`, `posts.author_id`, `posts.work_id`, `posts.content`, `posts.created_at` (where `author_id` = 이 사람)
- 쓰기 (내 프로필만): `profiles.nickname`, `profiles.preference`, `profiles.openchat_url`

## 가져다 쓰는 것 (components/, lib/)
- `components/Avatar.tsx`, `components/WorkCover.tsx`, `components/PostCard.tsx`, `components/OpenChatButton.tsx`
- `lib/supabase/client.ts`, `lib/supabase/server.ts`
- `lib/types.ts` — `Profile`, `Work`, `Post`
- `lib/dummy.ts` — DB 연결 전: `dummyProfiles`, `dummyWorks`, `dummyUserWorks`, `dummyPosts`

## 다른 사람과의 약속 (연결 지점)
- 남길(게시판): 글 카드의 작성자 아이콘을 누르면 `/profile/[author_id]`로 온다 → 이 주소를 바꾸지 않는다
- 남길(게시판): 쓴 글을 누르면 `/board/[postId]`, 작품을 누르면 `/board/work/[workId]`로 보낸다
- 준희(OpenChatButton): `url`에 `profiles.openchat_url`을 그대로 넘긴다
- 준희(매칭): 매칭 카드에서 상대 닉네임을 누르면 `/profile/[id]`로 온다

## 이번 MVP에서 안 하는 것
- 인생작 고정, 프로필 테마, 팔로우
- 프로필 사진 업로드
- 본 작품 추가 · 삭제 · 평가 수정 (온보딩에서만 입력)

## 완료 기준 (이렇게 되면 PR)
- `/profile`에서 내 정보 · 본 작품(탭) · 내 글이 보이고, 수정한 내용이 저장된다
- `/profile/[다른 사람 id]`에서 그 사람 정보와 "대화하기" 버튼이 보이고, 링크가 없으면 비활성이다
- 작품 · 글을 누르면 남길의 게시판 주소로 이동한다
- `npm run build` 성공
