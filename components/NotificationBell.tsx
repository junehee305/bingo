"use client";
// 알림 종 아이콘 (담당: 하연). 홈 위쪽에 붙는다. 안 읽은 알림 수를 빨간 배지로 보여 주고, 누르면 /notifications.
// 사용: <NotificationBell />
// 보안 규칙(RLS)상 내 알림만 세어진다. 화면이 다시 보이거나 앱으로 돌아오면 다시 센다.
import { useEffect, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";

export default function NotificationBell() {
  const [count, setCount] = useState(0);

  useEffect(() => {
    const supabase = createClient();
    let alive = true;

    async function load() {
      const { count, error } = await supabase
        .from("notifications")
        .select("id", { count: "exact", head: true })
        .is("read_at", null);
      if (alive && !error) setCount(count ?? 0);
    }

    void load();
    const onVisible = () => {
      if (document.visibilityState === "visible") void load();
    };
    window.addEventListener("focus", onVisible);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      alive = false;
      window.removeEventListener("focus", onVisible);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  return (
    <Link
      href="/notifications"
      className="tap relative flex h-9 w-9 items-center justify-center rounded-full text-zinc-700 dark:text-zinc-300"
      aria-label={count > 0 ? `알림, 안 읽은 알림 ${count}개` : "알림"}
    >
      <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden>
        <path d="M6 9a6 6 0 1 1 12 0c0 4.5 1.5 6.5 2.5 7.5h-17C4.5 15.5 6 13.5 6 9Z" strokeLinejoin="round" />
        <path d="M10 19.5a2 2 0 0 0 4 0" strokeLinecap="round" />
      </svg>
      {count > 0 && (
        <span className="absolute top-0.5 right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] leading-none font-semibold text-white">
          {count > 9 ? "9+" : count}
        </span>
      )}
    </Link>
  );
}
