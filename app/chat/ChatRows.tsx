// 채팅 목록의 줄들 (담당: 남길). 채팅 목록(/chat)과 차단한 채팅방(/chat/blocked)이 같은 모양으로 쓴다.
import Link from "next/link";
import Avatar from "@/components/Avatar";
import type { ChatListItem } from "./queries";

/** 대화 종류: AI 매칭은 종류(같은 평가 · 취향 · 랜덤)를 구분하지 않고 "매칭"으로만 보여 준다 */
const TYPE_LABEL = { different: "매칭", common: "매칭", taste: "매칭", random: "매칭", direct: "프로필에서 대화" } as const;

const timeFormat = new Intl.DateTimeFormat("ko-KR", { month: "numeric", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: "Asia/Seoul" });

export default function ChatRows({ chats, myId }: { chats: ChatListItem[]; myId: string }) {
  return (
    <ul>
      {chats.map((chat) => (
        <li key={chat.match_id}>
          <Link
            href={`/chat/${chat.match_id}`}
            className="flex items-center gap-3 border-b border-zinc-100 px-4 py-3 active:bg-zinc-50 dark:border-zinc-900 dark:active:bg-zinc-900"
          >
            <Avatar src={chat.partner.avatar_url} size={48} label={chat.partner.nickname ?? undefined} />
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline gap-2">
                <p className="truncate font-semibold">{chat.partner.nickname ?? "이름 없음"}</p>
                <span className="shrink-0 text-[11px] text-zinc-500">
                  {TYPE_LABEL[chat.match_type]}
                  {chat.work && ` · ${chat.work.title}`}
                </span>
              </div>
              <p className="mt-0.5 truncate text-sm text-zinc-600 dark:text-zinc-400">
                {chat.last_message.sender_id === myId ? "나: " : ""}
                {chat.last_message.content}
              </p>
            </div>
            <div className="flex shrink-0 flex-col items-end gap-1 self-start pt-1">
              <time dateTime={chat.last_message.created_at} className="text-[11px] text-zinc-400">
                {timeFormat.format(new Date(chat.last_message.created_at))}
              </time>
              {/* (하연 추가) 안 읽은 메시지 수 */}
              {chat.unread > 0 && (
                <span
                  className="flex h-5 min-w-5 items-center justify-center rounded-full bg-red-500 px-1.5 text-[11px] leading-none font-bold text-white"
                  aria-label={`안 읽은 메시지 ${chat.unread}개`}
                >
                  {chat.unread > 99 ? "99+" : chat.unread}
                </span>
              )}
            </div>
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** 불러오는 동안 보이는 목록 모양 */
export function ChatListSkeleton() {
  return (
    <div className="animate-pulse" aria-busy>
      {[0, 1, 2].map((i) => (
        <div key={i} className="flex items-center gap-3 border-b border-zinc-100 px-4 py-3 dark:border-zinc-900">
          <div className="h-12 w-12 rounded-full bg-zinc-200 dark:bg-zinc-800" />
          <div className="flex-1 space-y-2">
            <div className="h-4 w-1/3 rounded bg-zinc-200 dark:bg-zinc-800" />
            <div className="h-3 w-2/3 rounded bg-zinc-200 dark:bg-zinc-800" />
          </div>
        </div>
      ))}
    </div>
  );
}
