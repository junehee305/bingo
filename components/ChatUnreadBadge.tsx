"use client";
// 채팅 안 읽은 수 배지 (담당: 하연). 하단 탭 "채팅" 옆에 붙는다 (components/BottomTab.tsx).
// 사용: <ChatUnreadBadge pathname={pathname} />
// - 내 대화방들의 안 읽은 메시지 수를 더해서 보여 준다 (DB 함수 my_unread_chat_counts)
// - 화면(주소)이 바뀔 때, 새 메시지가 실시간으로 올 때, 앱으로 돌아올 때 다시 센다
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

export default function ChatUnreadBadge({ pathname }: { pathname: string }) {
  const [count, setCount] = useState(0);

  useEffect(() => {
    const supabase = createClient();
    let closed = false;
    let channel: ReturnType<typeof supabase.channel> | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;

    async function load() {
      const { data, error } = await supabase.rpc("my_unread_chat_counts");
      if (closed || error || !data) return;
      const rows = data as { unread: number }[];
      setCount(rows.reduce((sum, row) => sum + row.unread, 0));
    }

    void load();

    (async () => {
      // 로그인 정보를 실시간 서버에 먼저 넘긴다. 보안 규칙상 내가 당사자인 방의 메시지만 들어온다
      await supabase.realtime.setAuth();
      if (closed) return;
      channel = supabase
        .channel(`chat-unread:${pathname}`)
        .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages" }, () => {
          clearTimeout(timer);
          timer = setTimeout(load, 300); // 연달아 와도 한 번만
        })
        .subscribe();
    })();

    const onVisible = () => {
      if (document.visibilityState === "visible") void load();
    };
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      closed = true;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
      if (channel) supabase.removeChannel(channel);
    };
  }, [pathname]);

  if (count <= 0) return null;
  return (
    <span
      className="absolute top-1/2 left-full ml-1 flex -translate-y-1/2 h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] leading-none font-semibold text-white"
      aria-label={`안 읽은 메시지 ${count}개`}
    >
      {count > 99 ? "99+" : count}
    </span>
  );
}
