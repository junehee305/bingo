// (하연 추가 12/31) 댓글 조각(app/board/[postId]의 CommentItem · CommentForm · DeleteCommentButton, LikeButton의 CommentLikeButton)을
// 게시판 글 댓글과 오늘의 질문 댓글(app/question)이 같이 쓴다. 어느 쪽 저장 · 삭제 · 좋아요 함수를 부를지 이 값으로 고른다.
/** post: 게시판 글 댓글 (기본) / question: 오늘의 질문 댓글 */
export type CommentKind = "post" | "question";
