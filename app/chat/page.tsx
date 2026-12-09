import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import Avatar from "@/components/Avatar";
import ChatListLive from "./ChatListLive";
import { getChatList, getMyId } from "./queries";

export const metadata: Metadata = { title: "채팅 · BINGO" };

// 내 채팅 목록 (담당: 남길). 기능 명세: app/chat/README.md
// 새 메시지가 오면 ChatListLive가 목록을 다시 불러온다 (실시간)
// 내가 user_a 또는 user_b인 대화방 + 방마다 마지막 메시지, 최근 대화 순. 메시지 없는 방은 숨긴다.
// DB 조회(로그인 쿠키)는 요청 때 정해지므로 <Suspense> 안에서 한다 (cacheComponents 규칙)
/** 대화 종류: AI 매칭은 종류(같은 평가 · 취향 · 랜덤)를 구분하지 않고 "매칭"으로만 보여 준다 */
const TYPE_LABEL = { different: "매칭", common: "매칭", taste: "매칭", random: "매칭", direct: "프로필에서 대화" } as const;

const timeFormat = new Intl.DateTimeFormat("ko-KR", { month: "numeric", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: "Asia/Seoul" });

export default function ChatListPage() {
  return (
    <main>
      <header className="border-b border-zinc-200 px-4 py-3 dark:border-zinc-800">
        <h1 className="text-lg font-bold">채팅</h1>
      </header>
      <ChatListLive />
      <Suspense fallback={<ChatListSkeleton />}>
        <ChatList />
      </Suspense>
    </main>
  );
}

async function ChatList() {
  const myId = await getMyId();
  if (!myId) redirect("/login");
  const chats = await getChatList(myId);

  if (chats.length === 0) {
    return (
      <div className="px-4 py-20 text-center">
        <p className="text-sm font-semibold">아직 채팅이 없어요</p>
        <p className="mt-1 text-xs text-zinc-500">오늘의 매칭이나 프로필에서 대화하기를 눌러 보세요.</p>
        <Link href="/match" className="mt-4 inline-block rounded-full bg-foreground px-4 py-2 text-sm font-semibold text-background">
          오늘의 매칭 보기
        </Link>
      </div>
    );
  }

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
            <time dateTime={chat.last_message.created_at} className="shrink-0 self-start pt-1 text-[11px] text-zinc-400">
              {timeFormat.format(new Date(chat.last_message.created_at))}
            </time>
          </Link>
        </li>
      ))}
    </ul>
  );
}

function ChatListSkeleton() {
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
