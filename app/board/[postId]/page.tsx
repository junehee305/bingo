import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import BackHeader from "@/components/BackHeader";
import TrackEvent from "@/components/TrackEvent";
import WorkCover from "@/components/WorkCover";
import { WORK_TYPE_LABEL } from "@/lib/types";
import LikeButton from "../LikeButton";
import { getComments, getMyId, getPost } from "../queries";
import { PostAuthorHeader, PostQuestion, PostWorkLine } from "../PostMeta";
import PullToRefresh from "../PullToRefresh";
import CommentForm from "./CommentForm";
import CommentItem from "./CommentItem";
import MarkRead from "./MarkRead";
import PostBody from "./PostBody";
import { ReplyProvider } from "./ReplyContext";

// 글 상세 + 댓글 (담당: 남길). 기능 명세: app/board/README.md
// 주소의 postId와 DB 조회(로그인 쿠키)는 요청 때 정해지므로 <Suspense> 안에서 읽는다 (cacheComponents 규칙)
export default function PostDetailPage({ params, searchParams }: PageProps<"/board/[postId]">) {
  return (
    <main>
      {/* 위쪽 막대: 홈에서 열었으면(?from=home) "← 홈"이고 ←를 누르면 홈으로 (준희 추가) */}
      <Suspense fallback={<BackHeader title="게시판" />}>
        <PostBackHeader searchParams={searchParams} />
      </Suspense>
      {/* 아래로 당겨서 새로고침 + 다른 탭에 갔다 오면 새 댓글 불러오기 */}
      <PullToRefresh>
        <Suspense fallback={<PostSkeleton />}>
          {/* 댓글의 "답글 달기"와 하단 입력창이 "누구에게 답글 중인지"를 같이 본다 */}
          <ReplyProvider>
            <PostDetail params={params} />
          </ReplyProvider>
        </Suspense>
      </PullToRefresh>
    </main>
  );
}

async function PostBackHeader({ searchParams }: Pick<PageProps<"/board/[postId]">, "searchParams">) {
  const { from } = await searchParams;
  return from === "home" ? <BackHeader title="홈" backHref="/" /> : <BackHeader title="게시판" />;
}

async function PostDetail({ params }: { params: PageProps<"/board/[postId]">["params"] }) {
  const { postId } = await params;
  const post = await getPost(postId);
  if (!post) notFound();

  const [comments, myId] = await Promise.all([getComments(postId), getMyId()]);
  const { author, work } = post;
  // 댓글 수: 지워진 댓글("삭제된 댓글이에요")은 빼고 답글은 넣는다 (글 카드의 댓글 수와 같게)
  const commentCount = comments.reduce((n, c) => n + (c.deleted_at ? 0 : 1) + c.replies.length, 0);

  return (
    // 아래 여백: 하단 고정 댓글 입력창에 마지막 댓글이 가려지지 않게
    <div className="pb-24">
      <article className="relative px-4 pt-4 pb-5">
        {/* 작성자 + 작성 시간 (글 카드와 같은 조각, 오른쪽 ⋮ 메뉴 자리만 비움) */}
        <PostAuthorHeader author={author} createdAt={post.created_at} time="date" className="pr-10" />

        {/* 작품 종류 · 제목 + 글쓴이가 이 작품에 준 평가 (글 카드와 같은 조각) */}
        {work && <PostWorkLine work={work} rating={post.author_rating} linkTitle className="mt-4" />}

        {/* 글쓴이가 고른 질문 (글 카드와 같은 조각, 스포일러 글이어도 보인다) */}
        <PostQuestion question={post.question} className="mt-3" />

        {/* 본문 (자르지 않고 전체, 스포일러 포함 글은 남의 글이면 가림) + 내 글이면 오른쪽 위 ⋮ 메뉴: 글 수정 / 글 삭제 */}
        <PostBody
          postId={post.id}
          content={post.content}
          workId={work?.id ?? null}
          isMine={post.author_id === myId}
          hasRating={!!post.author_rating}
          hasSpoiler={post.has_spoiler === true}
        />

        {/* 행동 로그: 남의 글을 열었을 때만 (lib/events.ts) */}
        {post.author_id !== myId && <TrackEvent name="post_viewed" properties={{ post_id: post.id }} />}

        {/* (하연 추가) 읽음 기록: 로그인한 사람이 남의 글을 열면 → 홈 추천 · 작품별 게시판에서 "안 읽은 글"에서 빠짐 */}
        {myId && post.author_id !== myId && <MarkRead postId={post.id} />}

        {/* 작품 정보 박스 → 작품 게시판 */}
        {work && (
          <Link
            href={`/board/work/${work.id}`}
            className="tap mt-5 flex items-center gap-3 rounded-lg border border-zinc-200 p-3 dark:border-zinc-800"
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

        {/* 좋아요 하트 + 숫자 (글 카드와 같은 버튼, 조금 크게). 작품 정보 박스 아래 */}
        <div className="mt-4">
          <LikeButton postId={post.id} liked={post.liked_by_me === true} count={post.like_count} size="md" likers={post.likers} />
        </div>
      </article>

      {/* 댓글 */}
      <section className="border-t-8 border-zinc-100 dark:border-zinc-900" aria-label="댓글">
        <h2 className="px-4 pt-4 pb-1 text-sm font-semibold">
          댓글 <span className="text-zinc-500">{commentCount}</span>
        </h2>

        {comments.length > 0 ? (
          <ul>
            {comments.map((thread) => (
              <CommentItem key={thread.id} thread={thread} postAuthorId={post.author_id} myId={myId} />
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
