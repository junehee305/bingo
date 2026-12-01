import type { Metadata } from "next";
import Link from "next/link";
import Avatar from "@/components/Avatar";
import { DUMMY_ME_ID, getDummyChatList } from "@/lib/dummy";

export const metadata: Metadata = { title: "채팅 · BINGO" };

// 내 채팅 목록 (담당: 남길). 기능 명세: app/chat/README.md
// 지금은 lib/dummy.ts 더미, "나" = DUMMY_ME_ID.
// DB 연결 시: 내가 user_a 또는 user_b인 matches + 각 방의 마지막 messages 조회 → <Suspense>로 감싼다.
const TYPE_LABEL = { different: "다른 관점", common: "같은 관점", direct: "직접 대화" } as const;

const timeFormat = new Intl.DateTimeFormat("ko-KR", { month: "numeric", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: "Asia/Seoul" });

export default function ChatListPage() {
  const chats = getDummyChatList(DUMMY_ME_ID);

  return (
    <main>
      <header className="border-b border-zinc-200 px-4 py-3 dark:border-zinc-800">
        <h1 className="text-lg font-bold">채팅</h1>
      </header>

      {chats.length > 0 ? (
        <ul>
          {chats.map((chat) => (
            <li key={chat.match_id}>
              <Link
                href={`/chat/${chat.match_id}`}
                className="flex items-center gap-3 border-b border-zinc-100 px-4 py-3 active:bg-zinc-50 dark:border-zinc-900 dark:active:bg-zinc-900"
              >
                <Avatar size={48} label={chat.partner.nickname ?? undefined} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline gap-2">
                    <p className="truncate font-semibold">{chat.partner.nickname ?? "이름 없음"}</p>
                    <span className="shrink-0 text-[11px] text-zinc-500">
                      {TYPE_LABEL[chat.match_type]}
                      {chat.work && ` · ${chat.work.title}`}
                    </span>
                  </div>
                  <p className={`mt-0.5 truncate text-sm ${chat.last_message ? "text-zinc-600 dark:text-zinc-400" : "text-zinc-400"}`}>
                    {chat.last_message
                      ? `${chat.last_message.sender_id === DUMMY_ME_ID ? "나: " : ""}${chat.last_message.content}`
                      : "아직 대화가 없어요. 첫 인사를 건네 보세요!"}
                  </p>
                </div>
                <time dateTime={chat.updated_at} className="shrink-0 self-start pt-1 text-[11px] text-zinc-400">
                  {timeFormat.format(new Date(chat.updated_at))}
                </time>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <div className="px-4 py-20 text-center">
          <p className="text-sm font-semibold">아직 채팅이 없어요</p>
          <p className="mt-1 text-xs text-zinc-500">오늘의 매칭이나 프로필에서 대화하기를 눌러 보세요.</p>
          <Link href="/match" className="mt-4 inline-block rounded-full bg-foreground px-4 py-2 text-sm font-semibold text-background">
            오늘의 매칭 보기
          </Link>
        </div>
      )}
    </main>
  );
}
