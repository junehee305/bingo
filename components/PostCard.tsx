// 감상 글 카드 (담당: 준희). 홈 피드 · 게시판 · 작품별 게시판 · 프로필에서 같이 쓴다.
// 사용: <PostCard post={post} />  (post 모양: lib/types.ts의 PostWithRelations)
import Link from "next/link";
import Avatar from "./Avatar";
import WorkCover from "./WorkCover";
import { WORK_TYPE_LABEL, type PostWithRelations } from "@/lib/types";

const dateFormat = new Intl.DateTimeFormat("ko-KR", {
  month: "long",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
  timeZone: "Asia/Seoul",
});

export default function PostCard({ post }: { post: PostWithRelations }) {
  const { author, work } = post;

  return (
    <article className="border-b border-zinc-200 px-4 py-4 dark:border-zinc-800">
      {/* 작성자 */}
      <header className="flex items-center gap-2">
        <Avatar src={author.avatar_url} href={`/profile/${author.id}`} size={32} label={author.nickname ?? undefined} />
        <div className="min-w-0">
          <Link href={`/profile/${author.id}`} className="block truncate text-sm font-semibold">
            {author.nickname ?? "이름 없음"}
          </Link>
          <time dateTime={post.created_at} className="text-xs text-zinc-500">
            {dateFormat.format(new Date(post.created_at))}
          </time>
        </div>
      </header>

      <div className="mt-3 flex gap-3">
        {/* 본문 */}
        <Link href={`/board/${post.id}`} className="min-w-0 flex-1">
          {work && (
            <p className="mb-1 text-xs text-zinc-500">
              {WORK_TYPE_LABEL[work.type]} · <span className="font-medium text-zinc-700 dark:text-zinc-300">{work.title}</span>
            </p>
          )}
          <p className="line-clamp-3 text-[15px] leading-relaxed break-words whitespace-pre-line">{post.content}</p>
          <p className="mt-2 text-xs text-zinc-500">댓글 {post.comment_count}</p>
        </Link>

        {/* 작품 표지 */}
        {work && <WorkCover work={work} size="sm" href={`/board/work/${work.id}`} />}
      </div>
    </article>
  );
}
