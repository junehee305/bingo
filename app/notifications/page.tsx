import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import BackHeader from "@/components/BackHeader";
import { formatRelative } from "@/app/board/format";
import { getMyNotifications } from "./queries";
import NotificationList from "./NotificationList";

export const metadata: Metadata = { title: "알림 · BINGO" };

// 알림 목록 (담당: 하연). 기능 명세: app/notifications/README.md
// 홈 위쪽 🔔(components/NotificationBell.tsx)을 누르면 온다. 메일의 [BINGO에서 보기] 링크도 여기로 온다.
export default function NotificationsPage() {
  return (
    <main>
      <BackHeader title="알림" />
      <Suspense fallback={<NotificationSkeleton />}>
        <Notifications />
      </Suspense>
    </main>
  );
}

async function Notifications() {
  const items = await getMyNotifications();
  if (!items) redirect("/login?next=/notifications");

  if (items.length === 0) {
    return <p className="px-4 py-16 text-center text-sm text-zinc-500">아직 알림이 없어요</p>;
  }

  // 지난 시간("3분 전")은 서버에서 계산해서 넘긴다
  return <NotificationList items={items.map((n) => ({ ...n, time: formatRelative(n.created_at) }))} />;
}

function NotificationSkeleton() {
  return (
    <div className="animate-pulse" aria-busy>
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="flex items-center gap-3 border-b border-zinc-100 px-4 py-3 dark:border-zinc-900">
          <div className="h-10 w-10 rounded-full bg-zinc-200 dark:bg-zinc-800" />
          <div className="flex-1 space-y-2">
            <div className="h-4 w-3/4 rounded bg-zinc-200 dark:bg-zinc-800" />
            <div className="h-3 w-1/4 rounded bg-zinc-200 dark:bg-zinc-800" />
          </div>
        </div>
      ))}
    </div>
  );
}
