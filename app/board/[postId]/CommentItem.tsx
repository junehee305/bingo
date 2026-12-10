// 댓글 한 줄 (담당: 남길): 사진 · 닉네임 · (글쓴이면 "작성자") · 시간 · (내 댓글이면 같은 줄 오른쪽 끝에 삭제) · 내용
import Link from "next/link";
import Avatar from "@/components/Avatar";
import type { CommentWithAuthor } from "../queries";
import { formatDate } from "../format";
import DeleteCommentButton from "./DeleteCommentButton";

export default function CommentItem({
  comment,
  isPostAuthor,
  isMine,
}: {
  comment: CommentWithAuthor;
  isPostAuthor: boolean;
  isMine: boolean;
}) {
  const { author } = comment;
  return (
    <li className="flex gap-2 border-b border-zinc-100 px-4 py-3 dark:border-zinc-900">
      <Avatar src={author.avatar_url} href={`/profile/${author.id}`} size={32} label={author.nickname ?? undefined} />
      <div className="min-w-0 flex-1">
        {/* 한 줄 높이(20px) 안에서 닉네임 · "작성자" · 시간을 세로 가운데로 맞춘다 */}
        <p className="flex h-5 items-center gap-1.5">
          <Link href={`/profile/${author.id}`} className="min-w-0 truncate text-sm leading-5 font-semibold">
            {author.nickname ?? "이름 없음"}
          </Link>
          {/* 글쓴이가 단 댓글: 색 없이 회색 테두리 글자로만 표시 */}
          {isPostAuthor && (
            <span className="flex h-4 shrink-0 items-center rounded border border-zinc-300 px-1 text-[10px] leading-none font-medium text-zinc-500 dark:border-zinc-700 dark:text-zinc-400">
              작성자
            </span>
          )}
          <time dateTime={comment.created_at} className="shrink-0 text-xs leading-4 text-zinc-500">
            {formatDate(comment.created_at)}
          </time>
          {/* 내 댓글이면 이 줄 오른쪽 끝에 휴지통 */}
          {isMine && <DeleteCommentButton commentId={comment.id} />}
        </p>
        <p className="mt-0.5 text-sm leading-relaxed break-words whitespace-pre-wrap">{comment.content}</p>
      </div>
    </li>
  );
}
