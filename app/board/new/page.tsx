import type { Metadata } from "next";
import { Suspense } from "react";
import { dummyWorks } from "@/lib/dummy";
import NewPostForm from "./NewPostForm";

export const metadata: Metadata = { title: "새 글 쓰기 · BINGO" };

// 새 글 쓰기 (담당: 남길). 기능 명세: app/board/README.md
// - 작품 고르기: 지금은 lib/dummy.ts 더미 작품 목록 → 하연의 WorkSearch 완성 후 교체
// - ?workId=… 로 들어오면 그 작품을 미리 선택 (주소 값은 요청 때 정해지므로 <Suspense> 안에서 읽음)
export default function NewPostPage() {
  return (
    <main>
      <Suspense>
        <NewPostForm works={dummyWorks} />
      </Suspense>
    </main>
  );
}
