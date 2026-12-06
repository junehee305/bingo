import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import Avatar from "@/components/Avatar";
import BackHeader from "@/components/BackHeader";
import WorkCover from "@/components/WorkCover";
import { WORK_TYPE_LABEL } from "@/lib/types";
import { getComments, getMyId, getPost } from "../queries";
import { formatDate } from "../format";
import CommentForm from "./CommentForm";
import DeleteCommentButton from "./DeleteCommentButton";
import PostBody from "./PostBody";

// 글 상세 + 댓글 (담당: 남길). 기능 명세: app/board/README.md
// 주소의 postId와 DB 조회(로그인 쿠키)는 요청 때 정해지므로 <Suspense> 안에서 읽는다 (cacheComponents 규칙)
export default function PostDetailPage({ params }: PageProps<"/board/[postId]">) {
  return (
    <main>
      <BackHeader title="게시판" />
      <Suspense fallback={<PostSkeleton />}>
        <PostDetail params={params} />
      </Suspense>
    </main>
  );
}

async function PostDetail({ params }: { params: PageProps<"/board/[postId]">["params"] }) {
  const { postId } = await params;
  const post = await getPost(postId);
  if (!post) notFound();

  const [comments, myId] = await Promise.all([getComments(postId), getMyId()]);
  const { author, work } = post;

  return (
    // 아래 여백: 하단 고정 댓글 입력창에 마지막 댓글이 가려지지 않게
    <div className="pb-24">
      <article className="relative px-4 pt-4 pb-5">
        {/* 작성자 + 작성 시간 */}
        <header className="flex items-center gap-2 pr-10">
          <Avatar src={author.avatar_url} href={`/profile/${author.id}`} size={40} label={author.nickname ?? undefined} />
          <div className="min-w-0">
            <Link href={`/profile/${author.id}`} className="block truncate text-sm font-semibold">
              {author.nickname ?? "이름 없음"}
            </Link>
            <time dateTime={post.created_at} className="text-xs text-zinc-500">
              {formatDate(post.created_at)}
            </time>
          </div>
        </header>

        {/* 작품 종류 · 제목 */}
        {work && (
          <p className="mt-4 text-xs text-zinc-500">
            {WORK_TYPE_LABEL[work.type]} ·{" "}
            <Link href={`/board/work/${work.id}`} className="font-medium text-zinc-700 dark:text-zinc-300">
              {work.title}
            </Link>
          </p>
        )}

        {/* 본문 (자르지 않고 전체) + 내 글이면 오른쪽 위 ⋮ 메뉴: 글 수정 / 글 삭제 */}
        <PostBody postId={post.id} content={post.content} workId={work?.id ?? null} isMine={post.author_id === myId} />

        {/* 작품 정보 박스 → 작품 게시판 */}
        {work && (
          <Link
            href={`/board/work/${work.id}`}
            className="mt-5 flex items-center gap-3 rounded-lg border border-zinc-200 p-3 dark:border-zinc-800"
          >
            <WorkCover work={work} size="sm" />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold">{work.title}</span>
              <span className="block truncate text-xs text-zinc-500">
                {WORK_TYPE_LABEL[work.type]}
                {work.creator && ` · ${work.creator}`}
              </span>
            </span>
            <span className="text-xs text-zinc-500" aria-hidden>
              작품 게시판 →
            </span>
          </Link>
        )}
      </article>

      {/* 댓글 */}
      <section className="border-t-8 border-zinc-100 dark:border-zinc-900" aria-label="댓글">
        <h2 className="px-4 pt-4 pb-1 text-sm font-semibold">
          댓글 <span className="text-zinc-500">{comments.length}</span>
        </h2>

        {comments.length > 0 ? (
          <ul>
            {comments.map((comment) => (
              <li key={comment.id} className="flex gap-2 border-b border-zinc-100 px-4 py-3 dark:border-zinc-900">
                <Avatar src={comment.author.avatar_url} href={`/profile/${comment.author.id}`} size={32} label={comment.author.nickname ?? undefined} />
                <div className="min-w-0 flex-1">
                  <p className="flex items-baseline gap-2">
                    <Link href={`/profile/${comment.author.id}`} className="truncate text-sm font-semibold">
                      {comment.author.nickname ?? "이름 없음"}
                    </Link>
                    <time dateTime={comment.created_at} className="shrink-0 text-xs text-zinc-500">
                      {formatDate(comment.created_at)}
                    </time>
                  </p>
                  <p className="mt-0.5 text-sm leading-relaxed break-words whitespace-pre-wrap">{comment.content}</p>
                </div>
                {comment.author_id === myId && <DeleteCommentButton commentId={comment.id} />}
              </li>
            ))}
          </ul>
        ) : (
          <p className="px-4 py-10 text-center text-sm text-zinc-500">
            아직 댓글이 없어요.
            <br />
            회원님의 감상을 나눠 보세요.
          </p>
        )}
      </section>

      <CommentForm postId={post.id} />
    </div>
  );
}

function PostSkeleton() {
  return (
    <div className="animate-pulse space-y-3 px-4 pt-4" aria-busy>
      <div className="flex items-center gap-2">
        <div className="h-10 w-10 rounded-full bg-zinc-200 dark:bg-zinc-800" />
        <div className="h-4 w-1/3 rounded bg-zinc-200 dark:bg-zinc-800" />
      </div>
      <div className="h-4 w-full rounded bg-zinc-200 dark:bg-zinc-800" />
      <div className="h-4 w-full rounded bg-zinc-200 dark:bg-zinc-800" />
      <div className="h-4 w-2/3 rounded bg-zinc-200 dark:bg-zinc-800" />
    </div>
  );
}
