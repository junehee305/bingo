import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import PostForm from "../../PostForm";
import { getMyId, getMyRatings, getPost } from "../../queries";

export const metadata: Metadata = { title: "글 수정 · BINGO" };

// 글 수정 (담당: 남길). 새 글 쓰기와 같은 폼(PostForm)을 수정 모드로 쓴다.
// - 작품은 고정, 평가 · 질문 · 감상 · 스포일러 포함을 지금 값으로 채워 둔다. 댓글은 보이지 않는다
// - 없는 글이거나 내 글이 아니면 404 (저장도 DB 보안 규칙이 본인 글만 허용)
// - 주소의 postId와 DB 조회(로그인 쿠키)는 요청 때 정해지므로 <Suspense> 안에서 읽는다 (cacheComponents 규칙)
export default function EditPostPage({ params }: PageProps<"/board/[postId]/edit">) {
  return (
    <main>
      <Suspense>
        <EditPost params={params} />
      </Suspense>
    </main>
  );
}

async function EditPost({ params }: { params: PageProps<"/board/[postId]/edit">["params"] }) {
  const { postId } = await params;
  const [post, myId, myRatings] = await Promise.all([getPost(postId), getMyId(), getMyRatings()]);
  if (!post || !myId || post.author_id !== myId) notFound();

  return (
    <PostForm
      myRatings={myRatings}
      editPost={{ id: post.id, work: post.work, content: post.content, has_spoiler: post.has_spoiler ?? false, question: post.question ?? null }}
    />
  );
}
