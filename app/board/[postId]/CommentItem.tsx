// 댓글 한 줄 (담당: 남길): 사진 · 닉네임 · (글쓴이면 "작성자") · 시간 · (내 댓글이면 같은 줄 오른쪽 끝에 삭제) · 내용 · 좋아요 · 답글 달기
// (하연 추가) 스포일러 포함 댓글(has_spoiler): 남의 댓글이면 흐리게 가리고 "⚠ 스포일러 확인하기"를 누르면 보이기,
//            내 댓글이면 그대로 보이고 아래 작은 글씨로 안내 문구 (글 상세 PostBody와 같은 방식)
// (남길 추가) 대댓글: 댓글 아래에 답글을 한 단계만 들여 써서 보인다 (사진 24px). 답글에 단 답글도 같은 원댓글 아래에 붙는다.
//            답글이 남아 있는 지워진 댓글은 "삭제된 댓글이에요"로만 보인다.
//            시간은 홈 글 카드처럼 "N분 전" (7일부터 날짜), 시간에 마우스를 올리면 정확한 날짜 · 시각
import Link from "next/link";
import Avatar from "@/components/Avatar";
import type { CommentThread, CommentWithAuthor } from "../queries";
import { formatDate, formatRelative } from "../format";
import { CommentLikeButton } from "../LikeButton";
import { SpoilerReveal } from "../SpoilerBlur";
import DeleteCommentButton from "./DeleteCommentButton";
import { ReplyButton } from "./ReplyContext";
import type { CommentKind } from "../commentKind";

// (하연 추가 12/31) kind="question": 오늘의 질문 댓글(app/question)도 이 조각을 쓴다. 삭제 · 좋아요가 질문 댓글 함수로 간다.
//   postAuthorId: 글쓴이 ("작성자" 표시용). 질문 댓글은 글쓴이가 없어서 null
type Who = { postAuthorId: string | null; myId: string | null; kind?: CommentKind };

/** 댓글 하나 + 그 아래 답글들 */
export default function CommentItem({ thread, postAuthorId, myId, kind = "post" }: { thread: CommentThread } & Who) {
  const hasReplies = thread.replies.length > 0;
  return (
    <li className="border-b border-zinc-100 px-4 py-3 dark:border-zinc-900">
      <CommentRow comment={thread} postAuthorId={postAuthorId} myId={myId} kind={kind} hasReplies={hasReplies} />
      {hasReplies && (
        <ul className="mt-3 space-y-3 pl-10" aria-label="답글">
          {thread.replies.map((reply) => (
            <li key={reply.id}>
              <CommentRow comment={reply} postAuthorId={postAuthorId} myId={myId} kind={kind} isReply />
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}

function CommentRow({
  comment,
  postAuthorId,
  myId,
  kind = "post",
  isReply = false,
  hasReplies = false,
}: { comment: CommentWithAuthor; isReply?: boolean; hasReplies?: boolean } & Who) {
  const size = isReply ? 24 : 32;

  // 지워진 댓글 (답글이 남아 있어서 줄만 남음): 사진 자리는 빈 동그라미, 내용 대신 안내 문구, 좋아요 · 답글 달기 없음
  if (comment.deleted_at) {
    return (
      <div className="flex items-center gap-2">
        <span className="shrink-0 rounded-full bg-zinc-100 dark:bg-zinc-900" style={{ width: size, height: size }} aria-hidden />
        <p className="text-sm text-zinc-400">삭제된 댓글이에요</p>
      </div>
    );
  }

  const { author } = comment;
  const isMine = comment.author_id === myId;
  const body = <p className="mt-1 text-sm leading-relaxed break-words whitespace-pre-wrap">{comment.content}</p>;
  return (
    <div className="flex gap-2">
      <Avatar src={author.avatar_url} href={`/profile/${author.id}`} size={size} label={author.nickname ?? undefined} />
      <div className="min-w-0 flex-1">
        {/* 한 줄 높이(20px) 안에서 닉네임 · "작성자" · 시간을 세로 가운데로 맞춘다 */}
        <p className="flex h-5 items-center gap-1.5">
          <Link href={`/profile/${author.id}`} className="tap-text min-w-0 truncate text-sm leading-5 font-semibold">
            {author.nickname ?? "이름 없음"}
          </Link>
          {/* 글쓴이가 단 댓글: 색 없이 회색 테두리 글자로만 표시 */}
          {comment.author_id === postAuthorId && (
            <span className="flex h-4 shrink-0 items-center rounded border border-zinc-300 px-1 text-[10px] leading-none font-semibold text-zinc-500 dark:border-zinc-700 dark:text-zinc-400">
              작성자
            </span>
          )}
          <time dateTime={comment.created_at} title={formatDate(comment.created_at)} className="shrink-0 text-xs leading-4 text-zinc-500">
            {formatRelative(comment.created_at)}
          </time>
          {/* 내 댓글이면 이 줄 오른쪽 끝에 휴지통 */}
          {isMine && <DeleteCommentButton commentId={comment.id} hasReplies={hasReplies} kind={kind} />}
        </p>
        {comment.has_spoiler && !isMine ? <SpoilerReveal size="sm">{body}</SpoilerReveal> : body}
        {comment.has_spoiler && isMine && <p className="mt-1 text-xs text-zinc-500">스포일러 포함으로 표시한 글이에요. 다른 사람에게는 흐리게 가려져요.</p>}
        {/* 답글은 한 단계만: 답글의 "답글 달기"도 같은 원댓글에 붙는다 (서버에서 맞춤). 입력창에는 누른 댓글의 닉네임이 보인다 */}
        <div className="mt-2 flex items-center gap-3">
          <CommentLikeButton commentId={comment.id} liked={comment.liked_by_me} count={comment.like_count} kind={kind} />
          <ReplyButton commentId={comment.id} nickname={author.nickname ?? "이름 없음"} />
        </div>
      </div>
    </div>
  );
}
