"use client";
// 채팅 목록 실시간 새로고침 (담당: 남길). 화면은 그리지 않는다.
// 내가 들어간 방 어디든 새 메시지가 저장되면 목록(서버에서 그린 부분)을 다시 불러온다.
// 필터가 없어도 보안 규칙(RLS) 때문에 내가 당사자인 방의 메시지만 들어온다.
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function ChatListLive() {
  const router = useRouter();

  useEffect(() => {
    const supabase = createClient();
    let channel: ReturnType<typeof supabase.channel> | null = null;
    let closed = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    (async () => {
      // 로그인 정보를 실시간 서버에 먼저 넘긴다 (없으면 "비로그인"으로 보고 아무것도 안 보내 준다)
      await supabase.realtime.setAuth();
      if (closed) return;
      channel = supabase
        .channel("chat-list")
        .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages" }, () => {
          // 메시지가 연달아 와도 한 번만 새로고침
          clearTimeout(timer);
          timer = setTimeout(() => router.refresh(), 300);
        })
        .subscribe();
    })();

    return () => {
      closed = true;
      clearTimeout(timer);
      if (channel) supabase.removeChannel(channel);
    };
  }, [router]);

  return null;
}
