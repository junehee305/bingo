# app/board — 담당: 남길

## 한 줄 요약
감상 글을 최신순으로 보고, 작품을 골라 글을 쓰고, 댓글을 달고, 작품별로 모아 보는 게시판.

## 화면/파일 구성 (주소 → 파일)
| 주소 | 파일 | 설명 |
|---|---|---|
| `/board` | `app/board/page.tsx` | 작품 이름 검색 + 3열 표지 그리드 (`WorkGrid.tsx`) → 작품별 게시판 |
| `/board/new` | `app/board/new/page.tsx` | 새 글 쓰기 (`?workId=…`로 들어오면 작품 미리 선택) |
| `/board/[postId]` | `app/board/[postId]/page.tsx` | 글 전체 + 댓글 |
| `/board/[postId]/edit` | `app/board/[postId]/edit/page.tsx` | 글 수정 (내 글만, 새 글 쓰기와 같은 폼 `PostForm.tsx`) |
| `/board/work/[workId]` | `app/board/work/[workId]/page.tsx` | 작품 정보 + 그 작품 글 모음 |

- 이 Next.js 버전에서는 `params`, `searchParams`를 `await`로 받는다: `const { postId } = await params`
- 새 글 쓰기 · 글 수정은 같은 폼 `app/board/PostForm.tsx`를 쓴다 (`editPost`를 넘기면 수정 모드).
- 주의: 이 Next.js(Cache Components)는 화면을 떠나도 지우지 않고 숨겨 둔다(Activity). 입력값 · 잠금 같은 상태가 다시 들어와도 남으니, 폼은 링크로 들어올 때 `key={useRouter().bfcacheId}`로 초기화하고 숨길 때 풀 잠금은 useEffect 정리 함수에서 푼다 (`PostForm.tsx` 참고). 만들면 "저장 후 다시 들어가기 · 뒤로 · 앞으로"를 확인
- 글 카드는 `components/PostCard`를 쓴다. 게시판에만 필요한 작은 컴포넌트는 이 폴더 안에 만든다. (예: `app/board/CommentList.tsx`)

## 구현할 기능 (우선순위 순 체크리스트)
- [x] **`/board` 전체 글**
  - [x] 최신순(`created_at` 내림차순), 처음엔 20개
  - [x] 카드: 작성자 아이콘(누르면 `/profile/[author_id]`) · 작성자 닉네임 · 작품 제목 · 표지(누르면 `/board/work/[workId]`) · 본문 미리보기(몇 줄만) · 작성 시간
  - [x] 카드 본문을 누르면 `/board/[postId]`
  - [x] 오른쪽 아래 떠 있는 글쓰기 버튼(연필, 홈과 같음) → `/board/new`
  - [x] 글이 없으면 빈 상태 문구
- [x] **`/board/new` 새 글 쓰기**
  - [x] 작품 고르기: `works` 테이블 목록에서 선택 — `supabase.from('works').select('id, title, creator, type, cover_url')` (로그인한 사람만 조회 가능한 보안 규칙)
  - [x] `?workId=…`로 들어오면 그 작품을 미리 선택
  - [x] 감상 입력: 1~2000자, 글자 수 표시, 범위 밖이면 등록 버튼 비활성
  - [x] 작품을 안 고르면 등록 버튼 비활성
  - [x] (준희 추가) 평가 필수: 좋아요 / 그저 그래요 / 별로예요 중 하나를 골라야 등록 버튼 활성. `posts`가 아니라 `user_works.rating`에 upsert (온보딩 · 프로필 · AI 매칭과 같은 곳). 이미 평가한 작품이면 미리 선택
  - [x] 등록: `posts` 저장 (`author_id` = 나, `work_id`, `content`) → `/board/[새 postId]`로 이동
  - [x] 등록 중 버튼 중복 클릭 막기, 실패 시 안내 문구
  - [x] (준희) `works` 목록을 `<WorkSearch onSelect={...} />`로 교체 + 위에 "내가 본 작품"(평가한 작품) 바로 고르기
  - [x] (추가) "감상" 줄 오른쪽에 "스포일러 포함" 체크박스 (`SpoilerCheckbox.tsx`): 작품 고르기 전에는 흐리게, 체크하면 "다른 사람에게는 흐리게 가려져요." → `posts.has_spoiler` 저장
- [x] **`/board/[postId]` 글 상세**
  - [x] 글 전체: 작성자(아이콘 · 닉네임 → 프로필) · 작품(제목 · 표지 → 작품별 게시판) · 본문 · 작성 시간
  - [x] 없는 글이면 `notFound()`
  - [x] 댓글 목록: 오래된 순(`created_at` 오름차순), 작성자 닉네임 · 내용 · 시간
  - [x] (추가) 댓글 작성자 아이콘 · 닉네임 누르면 `/profile/[author_id]`
  - [x] 댓글 입력: 1~1000자 → `comments` 저장 (`post_id`, `author_id` = 나, `content`) → 목록에 바로 반영
  - [x] 내 댓글에만 삭제 버튼 → 삭제
  - [x] (하연 추가) 내 글이면 오른쪽 위 ⋮ 메뉴: 글 수정 · 글 삭제(빨강, "글을 삭제할까요?" 한 번 더 확인 → 작품별 게시판으로) (`PostBody.tsx`, `updatePost` · `deletePost`)
  - [x] (남길 변경) 글 수정은 인라인 대신 별도 화면 `/board/[postId]/edit`: 새 글 쓰기와 같은 폼(`PostForm.tsx`), 위쪽 막대 "취소 / 글 수정 / 저장", 작품 고정(바꾸기 없음), 평가 · 감상 · 스포일러 포함을 지금 값으로 채움, 하나라도 바뀌어야 저장, 저장하면 원래 글로. 댓글은 안 보임. 내 글이 아니면 404
- [x] **`/board/work/[workId]` 작품별 게시판**
  - [x] 작품 정보: 표지 · 제목 · 저자/감독(`creator`)
  - [x] 그 작품 글 최신순 (`posts where work_id`)
  - [x] "이 작품에 글쓰기" 버튼 → `/board/new?workId=[workId]`
  - [x] 없는 작품이면 `notFound()`
  - [x] (하연 추가) 게시글 위 "감상한 사람" 줄: 평가한 사람 사진 · 닉네임 · 평가 표정, 옆으로 넘겨 보기, 누르면 `/profile/[id]` (`RaterStrip.tsx`, `getRaters`). 없으면 "아직 감상한 사람이 없어요"
  - [x] (하연 수정) 제목 "감상 글" → "게시글", 빈 문구 "아직 게시글이 없어요. 첫 감상을 남겨 보세요!"
- [x] (하연 추가) **`/board` 작품 고르기 화면으로 변경** — 글 목록은 홈과 겹쳐서 없앰
  - [x] 맨 위 작품 이름 검색바 (제목 · 저자/감독, 띄어쓰기 · 대소문자 무시, 입력하는 대로 걸러짐)
  - [x] 종류 필터: 전체 / 책 / 영화/드라마
  - [x] 3열 표지 그리드 (표지 · 제목 · 저자/감독 · 글 수, 글 많은 순) → 누르면 `/board/work/[workId]`
  - [x] 검색 결과 · 작품이 없을 때 빈 상태 문구
  - [x] 정렬 메뉴(필터 줄 오른쪽 끝): 최신순(마지막 글 시각, 기본) / 게시글 많은 순 / 즐겨찾기한 작품
  - [x] 작품마다 ⋮ 메뉴: 즐겨찾기(별, 노랑) · 상단 고정(핀, 빨강, 고정 작품은 항상 맨 위) → `work_bookmarks` 테이블 (`supabase/migrations/20261206_hayeon_create_work_bookmarks.sql`)
  - [x] ⋮ 왼쪽에 내 평가 표정 아이콘 (`user_works.rating`)
- [x] (추가) **오류 화면** `app/board/error.tsx` — 불러오기 실패 시 안내 + 다시 시도 + 게시판(전체 글이면 홈)으로
- [x] (남길 추가) **게시판 다듬기 (12/9)**
  - [x] 작성 시간: 글 카드는 1분 미만 "방금 전", 60분 미만 "N분 전", 24시간 미만 "N시간 전", 7일 미만 "N일 전"(모두 내림), 7일부터 "12월 2일". 글 상세는 "12월 5일 오후 3:00" (댓글은 12/12부터 글 카드와 같게). 올해가 아니면 연도 붙임 (`format.ts`)
  - [x] 글쓴이 평가 표시: 글 카드 · 글 상세의 작품 줄 끝에 글쓴이가 그 작품에 준 평가(표정 + 글자). `user_works.rating`을 글과 따로 조회해 붙임 (`queries.ts` `attachAuthorRatings`, 프로필 글 목록도 같이)
  - [x] 스포일러 가리기 (`SpoilerBlur.tsx`): `posts.has_spoiler` 글은 본문을 흐리게 가림
    - 글 카드: 가운데 "⚠ 스포일러 포함" 표시만, 누르면 원래대로 글 상세로
    - 글 상세: 남의 글이면 "⚠ 스포일러 확인하기" 버튼(누르면 색이 진해짐)을 눌러야 보임. 내 글은 가리지 않고 안내 문구만
    - (하연 추가) 댓글도: 입력을 시작하면 입력칸 위에 "스포일러 포함" 체크 → `comments.has_spoiler`. 남의 댓글이면 작은 "⚠ 스포일러 확인하기"(`SpoilerReveal size="sm"`), 내 댓글은 가리지 않고 안내 문구만 (`[postId]/CommentForm.tsx`, `CommentItem.tsx`, DB: `20261212_hayeon_comment_spoiler.sql`)
  - [x] 글 카드 · 글 상세의 작성자 줄(사진 40px · 닉네임 · 시간)과 작품 줄(제목 + 평가)은 같은 조각 `PostMeta.tsx`를 씀 (두 화면 모양 통일)
  - [x] 댓글 작성자 표시: 글쓴이가 단 댓글은 닉네임 옆에 회색 테두리 "작성자" (`[postId]/CommentItem.tsx`). 내 댓글 휴지통은 닉네임 · 시간 줄 오른쪽 끝
  - [x] 글 삭제 확인 창: 이 작품에 내 평가가 있으면 버튼 위에 "평가도 같이 삭제하기" 체크박스 (기본 체크 안 함). 체크하면 `user_works` 한 줄도 지움 → 프로필 본 작품에서도 빠짐
  - [x] 자동 반영: 글 · 댓글을 쓰거나 고치거나 지우면 `revalidatePath("/", "layout")`로 홈 · 게시판 · 작품별 게시판 · 프로필이 다시 들어갈 때 새 내용으로. 글 삭제 후에는 그 글을 열기 전 화면(홈 · 프로필 · 작품별 게시판)으로 돌아가고, 주소로 바로 연 글이면 작품별 게시판으로
  - [x] 아래로 당겨서 새로고침 + 다른 화면 · 탭에 갔다 오면(30초 넘게 지났으면) 조용히 새로고침 (`PullToRefresh.tsx`, 게시판 · 작품별 게시판 · 글 상세 · 홈)
- [ ] (남길 추가) **글 좋아요 (12/12)** — `post_likes` 테이블 (`supabase/migrations/20261212_namgil_likes_follows.sql`)
  - [x] 글 카드 "댓글 N" 왼쪽 · 글 상세 작품 정보 박스 아래에 하트 + 좋아요 수 (`LikeButton.tsx`). 내가 누른 글은 빨간 하트
  - [x] 누르면 바로 바뀌고(useOptimistic) 저장 후 실제 숫자로 맞춤, 실패하면 원래대로. 서버에는 바꾸기가 아니라 원하는 상태를 보냄(`setPostLike`)
  - [x] 글 카드는 하트를 눌러도 글 상세로 넘어가지 않음
  - [x] (준희 추가) 글 상세에서만 하트 옆에 최근에 좋아요 누른 사람 프로필 아이콘(최대 3개, 글 목록 카드에서는 안 보임), 누르면 좋아요 누른 사람 목록 `/board/[postId]/likes` (최근에 누른 순, 줄을 누르면 그 사람 프로필)
  - [ ] 브라우저에서 직접 눌러 보기 (홈 · 작품별 게시판 · 글 상세 · 프로필)
- [ ] (남길 추가) **대댓글 (12/12)** — `comments.parent_id` · `deleted_at`, 함수 `delete_comment` (`supabase/migrations/20261212_namgil_comment_reply.sql`)
  - [x] 댓글 · 답글 아래 "답글 달기" → 하단 입력창 위에 "○○님에게 답글 남기는 중 ✕", 입력칸으로 커서 (`[postId]/ReplyContext.tsx`, `CommentForm.tsx`)
  - [x] 답글은 한 단계만: 원댓글 아래 들여 쓰기, 사진 24px. 답글에 단 답글도 같은 원댓글 아래로 (`createComment`에서 맞춤)
  - [x] 답글이 달린 댓글을 지우면 "삭제된 댓글이에요"로 남고 답글은 그대로. 답글이 없으면 완전히 삭제, 남은 답글까지 지워지면 "삭제된 댓글" 줄도 삭제 (DB 함수 `delete_comment`)
  - [x] 댓글 수: "삭제된 댓글"은 빼고 답글은 넣음 (글 카드 · 글 상세 · 프로필)
  - [x] 답글 알림: 원댓글 쓴 사람에게 "○○님이 회원님의 댓글에 답글을 남겼어요" (`notifications.type = 'reply'`). 원댓글 쓴 사람이 글쓴이면 댓글 알림 대신 답글 알림 하나만
  - [x] 댓글 시간도 글 카드처럼 "N분 전" (7일부터 날짜), 시간에 마우스를 올리면 정확한 날짜 · 시각
  - [ ] 브라우저에서 직접 눌러 보기 (답글 · 답글의 답글 · 삭제 3가지 · 알림)
- [ ] (남길 추가) **글쓰기 질문 (12/30)** — `posts.question` (`supabase/migrations/20261230_namgil_post_question.sql`)
  - [x] 새 글 쓰기: 평가를 고르면 그 평가에 맞는 질문 4개 (`QuestionPicker.tsx`). 하나 고르거나 안 골라도 됨, 고른 뒤 다른 질문으로 바꾸거나 ✕로 떼기, 평가를 바꾸면 떼어짐
  - [x] 입력칸 안 예시 문구도 평가에 따라 바뀜. 질문 · 예시 문구는 `questions.ts`에 모아 둠
  - [x] 글 카드 · 글 상세 본문 위에 질문 표시 (`PostMeta.tsx` `PostQuestion`)
  - [x] 글 수정에서도 질문 고르기 · 바꾸기 · 떼기. 원래 평가로 되돌리면 원래 질문도 돌아옴
  - [ ] 브라우저에서 직접 눌러 보기
- [ ] (남길 추가) **댓글 좋아요 (12/30)** — `comment_likes` 테이블 (`supabase/migrations/20261230_namgil_comment_likes.sql`)
  - [x] 댓글 · 답글 아래 "답글 달기" 왼쪽에 하트 + 좋아요 수. 글 좋아요와 같은 버튼(`LikeButton.tsx` `LikeHeart`), 내가 누른 댓글은 빨간 하트, "삭제된 댓글"에는 없음
  - [x] 누르면 바로 바뀌고 저장 후 실제 숫자로 맞춤, 실패하면 원래대로 (`setCommentLike`). 로그인 안 했으면 로그인 팝업
  - [ ] 브라우저에서 직접 눌러 보기

- [ ] (하연 추가) **홈 추천 정렬 · 작품별 게시판 정렬 (12/31)** — `post_reads` 테이블 (`supabase/migrations/20261231_hayeon_create_post_reads.sql`)
  - [x] 읽음 기록: 로그인한 사람이 남의 글 상세를 열면 `post_reads`에 기록 (`[postId]/MarkRead.tsx` → `markPostRead`). 내 글은 항상 읽은 글
  - [x] 홈 정렬 탭 "추천(기본) / 최신순 / HOT". 추천(`getRecommendedFeed`, 최근 글 300개 중 앞 20개): ① 팔로우한 사람의 안 읽은 글(그 안에서도 내가 본 작품 글 먼저) ② 내가 본 작품(`user_works`)의 안 읽은 글 ③ 마지막 댓글이 최근인 글 ④ 그 외 최신순. ①②는 최신 글 먼저
  - [x] 작품별 게시판 글: ① 팔로우한 사람의 안 읽은 글 ③ 마지막 댓글이 최근인 글 ④ 그 외 최신순 (`getPostsByWork`, 규칙은 `queries.ts` `rankPosts`)
  - [x] 로그인 안 했거나 팔로우 · 읽음 조회가 실패하면 ③ → ④ 순서만
  - [ ] 브라우저에서 직접 확인 (팔로우한 사람 새 글 · 읽은 뒤 내려가는지 · 댓글 달면 올라오는지)

## 쓰는 데이터 (읽기 / 쓰기: 테이블.칸)
- 읽기:
  - `posts.id`, `posts.author_id`, `posts.work_id`, `posts.content`, `posts.created_at`
  - `profiles.id`, `profiles.nickname`, `profiles.avatar_url` (작성자)
  - `works.id`, `works.title`, `works.creator`, `works.type`, `works.cover_url`
  - `posts.has_spoiler`, `posts.question`, `user_works.rating` (글쓴이 평가 표시)
  - `post_likes.post_id`, `post_likes.user_id` (좋아요 수 · 내가 눌렀는지)
  - `comments.id`, `comments.post_id`, `comments.author_id`, `comments.content`, `comments.created_at`
  - `comment_likes.comment_id`, `comment_likes.user_id` (댓글 좋아요 수 · 내가 눌렀는지)
  - `follows.following_id`, `user_works.work_id`, `post_reads.post_id` (추천 정렬: 팔로우 · 내가 본 작품 · 읽은 글, 모두 내 것만)
- 쓰기:
  - `posts.author_id`, `posts.work_id`, `posts.content`, `posts.has_spoiler`, `posts.question`
  - `comments.post_id`, `comments.author_id`, `comments.content`
  - `comments` 삭제 (본인 것만, DB 보안 규칙이 막아 줌)
  - `post_likes`, `comment_likes` 추가 · 삭제 (본인 좋아요만, DB 보안 규칙이 막아 줌)
  - `post_reads` 추가 · 갱신 (본인 기록만, 조회도 본인만)
- Supabase 조회 예시 (글 + 작성자 + 작품을 한 번에): `.from('posts').select('*, author:profiles(id, nickname, avatar_url), work:works(id, title, creator, type, cover_url)')`

## 가져다 쓰는 것 (components/, lib/)
- `components/PostCard.tsx`, `components/Avatar.tsx`, `components/WorkCover.tsx`
- `components/WorkSearch.tsx` (하연 완성 후)
- `lib/supabase/client.ts`, `lib/supabase/server.ts`
- `lib/types.ts` — `Post`, `Comment`, `Work`, `Profile`
- `lib/dummy.ts` — DB 연결 전: `dummyPosts`, `dummyComments`, `dummyWorks`, `dummyProfiles`

## 다른 사람과의 약속 (연결 지점)
- 하연(WorkSearch): 고른 작품은 `onSelect(work: Work)`로 받는다. 작품 저장(중복 방지)은 WorkSearch가 하고, 게시판은 받은 `work.id`로 글만 저장한다
- 하연(프로필): 작성자를 누르면 `/profile/[author_id]`로 보낸다. 프로필에서 글 · 작품을 누르면 `/board/[postId]`, `/board/work/[workId]`로 들어오니 주소를 바꾸지 않는다
- 준희(lib/dummy.ts): 더미 데이터는 DB 칸 이름과 같다. DB를 연결할 때는 더미를 Supabase 조회로 바꾸기만 하면 된다
- `posts.has_spoiler`: 글쓴이가 새 글 쓰기에서 직접 체크해 저장한다 (안 하면 기본값 false). 원래 schema.sql 주석은 "(부가) AI 스포 딱지" 용도

## 이번 MVP에서 안 하는 것
- 댓글 수정, 스포 딱지 (대댓글 · 알림은 12/12 추가)
- 무한 스크롤 (처음 20개만)
- 작품 없는 글 (DB는 허용하지만 화면에서는 작품을 꼭 고르게 한다)

## 완료 기준 (이렇게 되면 PR)
- 더미 데이터(또는 DB)로 4개 주소가 모두 열린다
- 새 글을 쓰면 상세 화면으로 가고, 전체 글 · 작품별 게시판에 보인다
- 댓글을 쓰고 내 댓글을 지울 수 있다
- 작성자 · 작품을 누르면 프로필 · 작품별 게시판으로 간다
- `npm run build` 성공
