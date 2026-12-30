import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import OpenLoginOnMount from "@/components/OpenLoginOnMount";
import ChatListLive from "./ChatListLive";
import ChatRows, { ChatListSkeleton } from "./ChatRows";
import MoreMenu from "./MoreMenu";
import PhoneVerify from "./PhoneVerify";
import { getChatList, getMyId, isPhoneVerified } from "./queries";

export const metadata: Metadata = { title: "채팅 · BINGO" };

// 내 채팅 목록 (담당: 남길). 기능 명세: app/chat/README.md
// 새 메시지가 오면 ChatListLive가 목록을 다시 불러온다 (실시간)
// 내가 user_a 또는 user_b인 대화방 + 방마다 마지막 메시지, 최근 대화 순. 메시지 없는 방은 숨긴다.
// 내가 차단한 사람과의 방도 숨긴다 → 오른쪽 위 ⋮ > 차단한 채팅방(/chat/blocked)에서 본다
// 휴대폰 인증을 안 한 사람에게는 목록 대신 인증 화면(PhoneVerify)을 보여 준다
// (준희 12/28) 로그인 없이도 열린다: 로그인 안 했으면 빈 목록("아직 채팅이 없어요") 위에 로그인 팝업
// DB 조회(로그인 쿠키)는 요청 때 정해지므로 <Suspense> 안에서 한다 (cacheComponents 규칙)
export default function ChatListPage() {
  return (
    <main>
      <header className="flex items-center justify-between border-b border-zinc-200 py-3 pr-2 pl-4 dark:border-zinc-800">
        <h1 className="text-lg font-semibold">채팅</h1>
        <div className="-my-1.5">
          <MoreMenu label="채팅 메뉴" items={[{ label: "차단한 채팅방", href: "/chat/blocked" }]} />
        </div>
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
  if (!myId) return <EmptyChats loginPopup />;
  if (!(await isPhoneVerified())) return <PhoneVerify key={myId} />;
  const chats = await getChatList(myId);

  if (chats.length === 0) return <EmptyChats />;

  return <ChatRows chats={chats} myId={myId} />;
}

function EmptyChats({ loginPopup = false }: { loginPopup?: boolean }) {
  return (
    <div className="px-4 py-20 text-center">
      {loginPopup && <OpenLoginOnMount next="/chat" />}
      <p className="text-sm font-semibold">아직 채팅이 없어요</p>
      <p className="mt-1 text-xs text-zinc-500">
        오늘의 매칭이나 프로필에서 대화하기를 눌러 보세요.
      </p>
      <Link
        href="/match"
        className="tap-fill mt-4 inline-block rounded-lg bg-foreground px-4 py-2 text-sm font-semibold text-background"
      >
        오늘의 매칭 보기
      </Link>
    </div>
  );
}
