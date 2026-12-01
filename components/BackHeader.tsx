"use client";
// 뒤로 가기 + 제목이 있는 위쪽 막대 (담당: 준희)
// 사용: <BackHeader title="작품 게시판" />
import { useRouter } from "next/navigation";

export default function BackHeader({ title }: { title?: string }) {
  const router = useRouter();
  return (
    <header className="sticky top-0 z-10 flex items-center gap-2 border-b border-zinc-200 bg-background/95 px-2 py-2 backdrop-blur dark:border-zinc-800">
      <button
        type="button"
        onClick={() => (window.history.length > 1 ? router.back() : router.push("/"))}
        className="rounded-full px-3 py-1.5 text-lg"
        aria-label="뒤로 가기"
      >
        ←
      </button>
      {title && <h1 className="truncate text-base font-semibold">{title}</h1>}
    </header>
  );
}
