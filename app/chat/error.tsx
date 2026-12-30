"use client";
// 채팅 오류 화면 (담당: 남길). 채팅 목록 · 채팅방을 불러오다 오류가 나면 그 화면 대신 보인다.
// 오류 화면은 꼭 클라이언트 컴포넌트여야 한다 (Next.js 규칙). retry()는 그 화면만 다시 불러온다.
// 채팅방에서는 하단 탭이 숨겨져 있으므로 "채팅 목록으로" 나갈 길을 꼭 둔다.
import { useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import BackHeader from "@/components/BackHeader";

export default function ChatError({ error, retry }: { error: unknown; retry: () => void }) {
  const inList = usePathname() === "/chat";

  useEffect(() => {
    console.error(error); // 브라우저 콘솔에 기록 (원인 찾기용)
  }, [error]);

  return (
    <main>
      <BackHeader title="채팅" />
      <div className="px-4 py-20 text-center" role="alert">
        <p className="text-sm font-semibold">{inList ? "채팅 목록을" : "대화를"} 불러오지 못했어요</p>
        <p className="mt-1 text-xs text-zinc-500">인터넷 연결을 확인하고 잠시 후 다시 시도해 주세요.</p>
        <div className="mt-4 flex justify-center gap-2">
          <button
            type="button"
            onClick={() => retry()}
            className="tap-fill h-9 rounded-lg bg-foreground px-4 text-sm font-semibold text-background"
          >
            다시 시도
          </button>
          <Link
            href={inList ? "/" : "/chat"}
            className="tap flex h-9 items-center rounded-lg border border-zinc-300 px-4 text-sm font-semibold dark:border-zinc-700"
          >
            {inList ? "홈으로" : "채팅 목록으로"}
          </Link>
        </div>
      </div>
    </main>
  );
}
