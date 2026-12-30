// 감상 글 카드 (담당: 준희). 홈 피드 · 게시판 · 작품별 게시판 · 프로필에서 같이 쓴다.
// 사용: <PostCard post={post} />  (post 모양: lib/types.ts의 PostWithRelations)
// from="home": 홈 피드에서 쓸 때. 글 상세 위쪽 막대가 "← 홈"이 되고 ←를 누르면 홈으로 간다 (/board/[postId]?from=home)
// (남길 추가)
// - 작성자 줄 · 작품 줄은 글 상세와 같은 조각을 쓴다 (app/board/PostMeta.tsx): 사진 크기 · 배치가 두 화면에서 같게
// - 작성 시간: "N분 전 / N시간 전 / N일 전", 7일부터는 날짜 (app/board/format.ts의 formatRelative)
// - 작품 줄 끝에 글쓴이가 그 작품에 준 평가 (post.author_rating)
// - 스포일러 포함 글(has_spoiler)은 본문을 흐리게 가리고 "스포일러 포함" 표시. 눌러도 펼치지 않고 글 상세로 간다
//   (글 상세에서 "스포일러 확인하기"를 눌러야 보인다)
// - 본문 영역 전체를 덮는 링크(→ 글 상세)가 본문 위에 깔린다
// - 댓글 수 왼쪽에 좋아요 하트 + 숫자 (app/board/LikeButton.tsx). 하트는 링크 위에 있어서 눌러도 글로 넘어가지 않는다
import Link from "next/link";
import { PostAuthorHeader, PostQuestion, PostWorkLine } from "@/app/board/PostMeta";
import LikeButton from "@/app/board/LikeButton";
import { SpoilerPreview } from "@/app/board/SpoilerBlur";
import WorkCover from "./WorkCover";
import type { PostWithRelations } from "@/lib/types";

export default function PostCard({ post, from }: { post: PostWithRelations; from?: "home" }) {
  const { author, work } = post;
  const body = <p className="line-clamp-3 text-[15px] leading-relaxed break-words whitespace-pre-line">{post.content}</p>;

  return (
    <article className="border-b border-zinc-200 px-4 py-4 dark:border-zinc-800">
      <PostAuthorHeader author={author} createdAt={post.created_at} time="relative" />

      <div className="mt-3 flex gap-3">
        {/* 본문 (영역 전체가 글 상세 링크) */}
        <div className="relative min-w-0 flex-1">
          {work && <PostWorkLine work={work} rating={post.author_rating} className="mb-1" />}
          {/* (남길 추가) 글쓴이가 고른 질문: 스포일러로 가린 글이어도 질문은 보인다 */}
          <PostQuestion question={post.question} className="mb-1" />
          {post.has_spoiler ? <SpoilerPreview>{body}</SpoilerPreview> : body}
          {/* (남길 추가) 좋아요 하트(누르면 바로 좋아요, 링크 위에 올라가 있음) + 댓글 수 */}
          {/* 좋아요 누른 사람 아이콘은 글 목록에서는 안 보이고 글 상세(app/board/[postId])에서만 보인다 */}
          <div className="mt-2 flex items-center gap-3 text-xs text-zinc-500">
            <LikeButton postId={post.id} liked={post.liked_by_me === true} count={post.like_count} />
            <span>댓글 {post.comment_count}</span>
          </div>
          <Link href={from ? `/board/${post.id}?from=${from}` : `/board/${post.id}`} className="absolute inset-0" aria-label={`${author.nickname ?? "이름 없음"}님의 글 보기`} />
        </div>

        {/* 작품 표지 */}
        {work && <WorkCover work={work} size="sm" href={`/board/work/${work.id}`} />}
      </div>
    </article>
  );
}
