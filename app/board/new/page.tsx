import type { Metadata } from "next";
import { Suspense } from "react";
import NewPostForm from "./NewPostForm";
import { getWorks } from "../queries";

export const metadata: Metadata = { title: "새 글 쓰기 · BINGO" };

// 새 글 쓰기 (담당: 남길). 기능 명세: app/board/README.md
// - 작품 고르기: works 테이블 전체 목록 → 하연의 WorkSearch 완성 후 교체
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
  const works = await getWorks();
  return <NewPostForm works={works} />;
}
