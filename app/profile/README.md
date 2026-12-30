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
- [x] **윗부분**: 프로필 사진 + 닉네임 + 취향 소개글(`preference`)
  - [x] 프로필 사진: 내가 본 작품 표지 중 하나를 골라 `profiles.avatar_url`에 저장 (없으면 기본 아이콘, `ProfilePhoto` · `AvatarPicker`)
- [x] 없는 id면 "사용자를 찾을 수 없어요" (Next.js `notFound()`)
- [x] **다른 사람 프로필**: "대화하기" 버튼 (`components/ChatButton`) → 앱 내 대화창 `/chat/[matchId]`
- [x] **내 프로필**: "프로필 수정"(`/profile/edit`) → 사진 · 닉네임 · 소개글 수정
  - [x] 닉네임 중복 확인 (온보딩과 같은 규칙)
  - [x] 로그인 정보(이메일) 보기 + 비밀번호 바꾸기 (현재 비밀번호 확인 후 변경)
- [x] **본 작품**: 책 / 영화·드라마 탭
  - 책 탭: `works.type = 'book'`
  - 영화·드라마 탭: `works.type`이 `'movie'` 또는 `'drama'`
  - [x] 표지 격자 (`components/WorkCover`) + 평가 표시 (표정 아이콘 `RatingBadge`) (5 좋아요 / 3 그저 그래요 / 1 별로예요 / 없으면 표시 안 함)
  - [x] 작품 누르면 `/board/work/[workId]` (남길의 작품별 게시판)
  - [x] 본 작품이 없으면 빈 상태 문구
  - [x] 평가별로 모아 보기: 탭 아래 칩(전체 / 좋아요 / 그저 그래요 / 별로예요 / 평가 전), 탭을 바꿔도 유지
  - [x] 내 프로필: 격자 맨 앞 "+" → 작품 검색(지금 탭 종류) → 평가 고르기(선택) → `user_works` 저장 (`AddWorkSheet`)
  - [x] 내 프로필: 평가 자리를 눌러 뜨는 창 아래 "감상한 작품에서 삭제" → 한 번 더 확인 → `user_works`에서 삭제 (작성한 게시글은 남음, `RateWorkButton`)
- [x] **쓴 글**: 아래로 스크롤하면 이 사람이 쓴 글 최신순 (`components/PostCard`), 누르면 `/board/[postId]`
  - (남길 변경) 전부 보여 줌 (작품별 게시판과 같음, 원래 20개 제한)
- [x] 로그아웃 버튼 (`components/LogoutButton`, 프로필 관리 > 로그인 정보, "비밀번호 변경" 옆에 같은 글씨 모양)
- [x] 회원 탈퇴 (프로필 관리 맨 아래, '탈퇴' 입력 확인 → 계정 삭제 · 관련 데이터 함께 삭제 → /login, `app/profile/actions.ts`)
- [ ] (남길 추가) **팔로우 (12/12)** — `follows` 테이블 (`supabase/migrations/20261212_namgil_likes_follows.sql`)
  - [x] 닉네임 아래 "작품 N · 게시글 N" 다음 줄에 "팔로워 N · 팔로잉 N" (`getFollowStats`), 누르면 목록
  - [x] 다른 사람 프로필: "대화하기" 왼쪽에 같은 크기 팔로우 버튼 (`FollowButton.tsx`). 팔로우 중이면 테두리 "팔로잉", 누르면 언팔로우. 누르자마자 바뀌고 저장 후 숫자 맞춤 (`setFollow`)
  - [x] 목록 `/profile/[id]/followers`, `/profile/[id]/following` (`FollowList.tsx`): 사진 · 닉네임, 누르면 그 사람 프로필, 최근 팔로우 순, 없으면 빈 문구. 없는 사람이면 404
  - [ ] 브라우저에서 직접 눌러 보기 (두 계정으로 팔로우 → 상대 팔로워 수 · 목록)

## 쓰는 데이터 (읽기 / 쓰기: 테이블.칸)
- 읽기:
  - `profiles.id`, `profiles.nickname`, `profiles.avatar_url`, `profiles.preference`
  - `follows.follower_id`, `follows.following_id` (팔로워 · 팔로잉 수와 목록. 사람을 붙일 때 `profiles!follows_follower_id_fkey` / `profiles!follows_following_id_fkey`로 칸을 정한다)
  - `user_works.user_id`, `user_works.work_id`, `user_works.rating` + `works.id`, `works.title`, `works.creator`, `works.type`, `works.cover_url`
  - `posts.id`, `posts.author_id`, `posts.work_id`, `posts.content`, `posts.created_at` (where `author_id` = 이 사람)
- 쓰기 (내 프로필만): `profiles.nickname`, `profiles.preference`, `profiles.avatar_url`
- 쓰기 (내 팔로우만): `follows` 추가 · 삭제 (follower_id = 나, DB 보안 규칙이 막아 줌)

## 가져다 쓰는 것 (components/, lib/)
- `components/Avatar.tsx`, `components/WorkCover.tsx`, `components/PostCard.tsx`, `components/ChatButton.tsx`
- `lib/supabase/client.ts`, `lib/supabase/server.ts`
- `lib/types.ts` — `Profile`, `Work`, `Post`
- `lib/dummy.ts` — DB 연결 전: `dummyProfiles`, `dummyWorks`, `dummyUserWorks`, `dummyPosts`

## 다른 사람과의 약속 (연결 지점)
- 남길(게시판): 글 카드의 작성자 아이콘을 누르면 `/profile/[author_id]`로 온다 → 이 주소를 바꾸지 않는다
- 남길(게시판): 쓴 글을 누르면 `/board/[postId]`, 작품을 누르면 `/board/work/[workId]`로 보낸다
- 준희(ChatButton · 채팅): 대화방 id를 `matchId`로 넘긴다. 둘 사이에 이미 매칭이 있으면 그 id, 없으면 `match_type = 'direct'` 매칭을 만들어 그 id (지금은 더미 `getDummyChatIdWith`)
- 준희(매칭): 매칭 카드에서 상대 닉네임을 누르면 `/profile/[id]`로 온다

## 이번 MVP에서 안 하는 것
- 인생작 고정, 프로필 테마
- 프로필 사진 업로드
- 본 작품 삭제 (추가는 내 프로필 표지 줄 아래 + 버튼에서 가능. 평가는 내 프로필에서 평가 자리를 눌러 추가 · 변경 가능)

## 완료 기준 (이렇게 되면 PR)
- `/profile`에서 내 정보 · 본 작품(탭) · 내 글이 보이고, 수정한 내용이 저장된다
- `/profile/[다른 사람 id]`에서 그 사람 정보와 "대화하기" 버튼이 보이고, 누르면 그 사람과의 대화창으로 간다
- 작품 · 글을 누르면 남길의 게시판 주소로 이동한다
- `npm run build` 성공
