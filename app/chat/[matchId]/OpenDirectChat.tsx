"use client";
// "대화방 여는 중" 화면 (담당: 남길). 상대와의 "프로필에서 대화" 방이 아직 없을 때만 보인다.
// 화면이 뜨면 openDirectChat(Server Action)으로 방을 만들고 진짜 방 주소로 바꿔 이동한다.
// 방 생성을 페이지 그리기가 아니라 Server Action에서 하는 이유: 링크 미리 불러오기(prefetch)로 방이 생기지 않게.
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import BackHeader from "@/components/BackHeader";
import { openDirectChat } from "../actions";

export default function OpenDirectChat({ partnerId, partnerName }: { partnerId: string; partnerName: string }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const started = useRef(false); // 개발 모드에서 effect가 두 번 실행돼도 한 번만 만들기

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    openDirectChat(partnerId).then((result) => {
      if (result.ok) router.replace(`/chat/${result.data.matchId}`);
      else setError(result.error);
    });
  }, [partnerId, router]);

  return (
    <main>
      <BackHeader title="프로필에서 대화" />
      <p className="px-4 py-16 text-center text-sm text-zinc-500" role={error ? "alert" : "status"}>
        {error ?? `${partnerName}님과의 대화방 여는 중…`}
      </p>
    </main>
  );
}
