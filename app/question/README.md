# app/question — 담당: 하연

## 한 줄 요약
홈 "오늘의 질문" 탭: 매일 한국 시간 자정에 바뀌는 질문 하나에 댓글로 답한다. 글을 안 써도 가볍게 참여할 수 있게.

## 화면/파일 구성
| 주소 | 파일 | 설명 |
|---|---|---|
| `/?sort=question` | `app/page.tsx` `TodayQuestion` | 홈 정렬 줄 왼쪽 탭. 오늘 질문 + 댓글 + 아래 고정 입력창, 그 밑에 지난 질문 |
| `/question/[id]` | `app/question/[id]/page.tsx` | 질문 하나 + 댓글 (지난 질문 · 답글 알림에서 들어옴). 7일 지난 질문은 404 |

- `daily.ts`: 오늘 질문 가져오기 · 만들기 (서버 전용). 질문 지시문 · 관점 목록 · 예비 질문도 여기
- `queries.ts`: 지난 질문 · 질문 하나 · 댓글 조회 / `actions.ts`: 댓글 저장 · 삭제 · 좋아요
- `QuestionThread.tsx`: 날짜 · 질문 + 댓글 + 입력창 (홈 탭과 질문 화면이 같이 씀), `PastQuestionList`
- 댓글 조각은 게시판 것(`app/board/[postId]`의 `CommentItem` · `CommentForm` · `DeleteCommentButton`, `LikeButton`의 `CommentLikeButton`)을 `kind="question"`으로 그대로 쓴다

## 질문 만들기
- 예약 실행(Cron) 대신 **그날 처음 누군가 탭을 열 때** 만든다 (Vercel 무료 Cron은 최대 1시간 늦을 수 있어서). 같은 날짜는 한 줄만(unique)
- Claude(`lib/claude.ts`)에게 묻는다: 정중한 "~나요?" 말투(기준에 안 맞으면 버림), 뻔한 질문 금지, 특정 작품 이름 없이 누구나 답할 수 있게, 60자 안쪽.
  날마다 다른 "관점"(`ANGLES`)을 하나 정해 주고 최근 질문을 넘겨서 겹치지 않게 한다
- 기준(길이 · 금지 표현 · 이모지 · 최근 질문과 같음)에 안 맞거나 실패하면 예비 질문(`FALLBACK_QUESTIONS`)에서 고른다
- 질문 문구를 바꾸고 싶으면 `daily.ts`의 `SYSTEM` · `ANGLES` · `FALLBACK_QUESTIONS`만 고치면 된다. 이미 저장된 날짜의 질문은 안 바뀐다
- 새 질문을 저장할 때 7일(오늘 포함)보다 오래된 질문을 지운다 → 댓글 · 좋아요 · 알림도 같이 지워진다

## 체크리스트
- [x] DB: `daily_questions` · `daily_question_comments` · `daily_question_comment_likes`, 함수 `delete_question_comment`, 답글 알림 (`supabase/migrations/20261231_hayeon_daily_questions.sql`)
- [x] 홈 정렬 탭(추천 / 최신순 / HOT) 바로 왼쪽 "오늘의 질문" 탭(사이에 구분선) → 오늘 질문 + 댓글 + 입력창 + 지난 질문 (최대 6개, 날짜 · 질문 · 댓글 수)
- [x] 안 본 새 질문이 있으면 탭 글자 오른쪽 위에 빨간 점 (`QuestionTabDot.tsx`, 이 브라우저 localStorage에 마지막으로 본 날짜). 오늘 질문을 열면 사라짐
- [x] 질문 말투는 "~나요?" (예: 제목만 보고 별 기대 없이 틀었다가 밤새 붙잡고 있었던 작품이 있나요?), 답변이 없을 때 "아직 답변이 없어요. 첫 번째로 답변을 남겨보세요!"
- [x] 댓글: 답글(한 단계) · 좋아요 · 스포일러 가리기 · 삭제("삭제된 댓글") — 게시판과 같음. 로그인 안 했으면 보기만, 쓰려고 하면 로그인 팝업
- [x] 답글 알림: 원댓글 쓴 사람에게 "○○님이 오늘의 질문에 남긴 회원님의 댓글에 답글을 달았어요" → 누르면 그 질문 (`notifications.type = 'question_reply'`)
- [ ] 브라우저에서 직접 확인 (질문 생성 · 새로고침해도 같은 질문 · 댓글 기능 · 알림 · 지난 질문)

## 쓰는 데이터
- 읽기: `daily_questions`, `daily_question_comments`, `daily_question_comment_likes`, `profiles(id, nickname, avatar_url)` — 로그인 안 한 사람도 읽을 수 있음
- 쓰기: `daily_question_comments` · `daily_question_comment_likes` (본인 것만), `daily_questions`는 서비스 키(`lib/supabase/admin.ts`)로만
