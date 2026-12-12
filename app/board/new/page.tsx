import type { Metadata } from "next";
import { Suspense } from "react";
import TrackEvent from "@/components/TrackEvent";
import PostForm from "../PostForm";
import { getMyRatings, getWorks } from "../queries";

export const metadata: Metadata = { title: "새 글 쓰기 · BINGO" };

// 새 글 쓰기 (담당: 남길). 기능 명세: app/board/README.md
// - 작품 고르기: 내가 평가한 작품 바로 고르기 + WorkSearch(하연)로 검색. works 목록은 ?workId 미리 선택 · 내가 본 작품 표시용
// - 평가(좋아요/그저 그래요/별로예요) 필수: user_works에 저장. 이미 평가한 작품이면 미리 선택 (AI 매칭이 이 평가를 씀)
// - ?workId=… 로 들어오면 그 작품을 미리 선택 (주소 값과 DB 조회는 요청 때 정해지므로 <Suspense> 안에서 읽음)
export default function NewPostPage({ searchParams }: PageProps<"/board/new">) {
  return (
    <main>
      <Suspense>
        <NewPost searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function NewPost({ searchParams }: { searchParams: PageProps<"/board/new">["searchParams"] }) {
  const [works, myRatings, { workId }] = await Promise.all([getWorks(), getMyRatings(), searchParams]);
  return (
    <>
      {/* 행동 로그: 글쓰기 화면에 들어옴 (실제로 쓴 글은 posts에 남으니, 들어왔다가 안 쓰고 나간 비율을 볼 수 있다) */}
      <TrackEvent name="post_write_opened" properties={typeof workId === "string" ? { work_id: workId } : {}} />
      <PostForm works={works} myRatings={myRatings} />
    </>
  );
}
