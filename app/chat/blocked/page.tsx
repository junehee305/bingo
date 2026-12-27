import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import BackHeader from "@/components/BackHeader";
import ChatRows, { ChatListSkeleton } from "../ChatRows";
import PhoneVerify from "../PhoneVerify";
import { getChatList, getMyId, isPhoneVerified } from "../queries";

export const metadata: Metadata = { title: "차단한 채팅방 · BINGO" };

// 차단한 채팅방 (담당: 남길). 채팅 목록 오른쪽 위 ⋮ > 차단한 채팅방
// 내가 차단 중인 사람과의 방만, 채팅 목록과 같은 모양으로 보여 준다. 방에 들어가면 ⋮에서 차단 해제할 수 있다.
// DB 조회(로그인 쿠키)는 요청 때 정해지므로 <Suspense> 안에서 한다 (cacheComponents 규칙)
export default function BlockedChatsPage() {
  return (
    <main>
      <BackHeader title="차단한 채팅방" />
      <Suspense fallback={<ChatListSkeleton />}>
        <BlockedChats />
      </Suspense>
    </main>
  );
}

async function BlockedChats() {
  const myId = await getMyId();
  if (!myId) redirect("/login");
  if (!(await isPhoneVerified())) return <PhoneVerify key={myId} />;
  const chats = await getChatList(myId, { blocked: true });

  if (chats.length === 0) {
    return <p className="px-4 py-20 text-center text-sm text-zinc-500">차단한 채팅방이 없어요</p>;
  }
  return <ChatRows chats={chats} myId={myId} />;
}
