import type { Metadata } from "next";
import { Suspense } from "react";
import NewPostForm from "./NewPostForm";
import { getMyRatings, getWorks } from "../queries";

export const metadata: Metadata = { title: "새 글 쓰기 · BINGO" };

// 새 글 쓰기 (담당: 남길). 기능 명세: app/board/README.md
// - 작품 고르기: 내가 평가한 작품 바로 고르기 + WorkSearch(하연)로 검색. works 목록은 ?workId 미리 선택 · 내가 본 작품 표시용
// - 평가(좋아요/그저 그래요/별로예요) 필수: user_works에 저장. 이미 평가한 작품이면 미리 선택 (AI 매칭이 이 평가를 씀)
// - ?workId=… 로 들어오면 그 작품을 미리 선택 (주소 값과 DB 조회는 요청 때 정해지므로 <Suspense> 안에서 읽음)
export default function NewPostPage() {
  return (
    <main>
      <Suspense>
        <NewPost />
      </Suspense>
    </main>
  );
}

async function NewPost() {
  const [works, myRatings] = await Promise.all([getWorks(), getMyRatings()]);
  return <NewPostForm works={works} myRatings={myRatings} />;
}
