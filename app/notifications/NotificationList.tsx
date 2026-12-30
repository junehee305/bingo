"use client";
// 알림 목록 (담당: 하연): 누르면 읽음 표시 후 그 화면으로. 안 읽은 알림은 배경이 연하게 칠해진다.
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Avatar from "@/components/Avatar";
import { notificationHref, notificationText } from "@/lib/notifications/text";
import { markAllRead, markRead } from "./actions";
import type { NotificationItem } from "./queries";

type Item = NotificationItem & { time: string };

/** 사람이 없는 알림(오늘의 매칭)에 쓰는 아이콘 */
const TYPE_ICON = { comment: "💬", reply: "↪️", question_reply: "↪️", favorite_post: "⭐", match: "✨", chat: "💌" } as const; // reply: 남길 추가

export default function NotificationList({ items }: { items: Item[] }) {
  const router = useRouter();
  const [readIds, setReadIds] = useState<Set<string>>(new Set());
  const [pending, startTransition] = useTransition();

  const isUnread = (n: Item) => !n.read_at && !readIds.has(n.id);
  const unreadCount = items.filter(isUnread).length;

  function open(n: Item) {
    if (isUnread(n)) {
      setReadIds((s) => new Set(s).add(n.id));
      void markRead(n.id); // 기다리지 않고 바로 이동
    }
    router.push(notificationHref(n));
  }

  function readAll() {
    setReadIds(new Set(items.map((n) => n.id)));
    startTransition(async () => {
      await markAllRead();
    });
  }

  return (
    <>
      <div className="flex items-center justify-between px-4 py-2">
        <p className="text-xs text-zinc-500">안 읽은 알림 {unreadCount}</p>
        <button
          type="button"
          onClick={readAll}
          disabled={pending || unreadCount === 0}
          className="tap-text text-xs text-zinc-500 underline underline-offset-2 disabled:no-underline disabled:opacity-40"
        >
          모두 읽음
        </button>
      </div>
      <ul>
        {items.map((n) => {
          const unread = isUnread(n);
          return (
            <li key={n.id}>
              <button
                type="button"
                onClick={() => open(n)}
                className={`tap flex w-full items-center gap-3 border-b border-zinc-100 px-4 py-3 text-left dark:border-zinc-900 ${
                  unread ? "bg-amber-50 dark:bg-zinc-900" : ""
                }`}
              >
                <span className="relative shrink-0">
                  {n.type === "match" ? (
                    <span className="flex h-10 w-10 items-center justify-center rounded-full bg-zinc-100 text-lg dark:bg-zinc-800" aria-hidden>
                      {TYPE_ICON.match}
                    </span>
                  ) : (
                    <Avatar src={n.actor_avatar_url} size={40} label={n.actor_nickname ?? undefined} />
                  )}
                  {n.type !== "match" && (
                    <span className="absolute -right-1 -bottom-1 text-xs" aria-hidden>
                      {TYPE_ICON[n.type]}
                    </span>
                  )}
                </span>
                <span className="min-w-0 flex-1">
                  <span className={`block text-sm break-keep ${unread ? "font-semibold" : "text-zinc-600 dark:text-zinc-400"}`}>
                    {notificationText(n)}
                  </span>
                  <span className="mt-0.5 block text-xs text-zinc-500">{n.time}</span>
                </span>
                {unread && <span className="h-2 w-2 shrink-0 rounded-full bg-red-500" aria-label="안 읽음" />}
              </button>
            </li>
          );
        })}
      </ul>
    </>
  );
}
