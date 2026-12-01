import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import BackHeader from "@/components/BackHeader";
import { DUMMY_ME_ID, getDummyChat } from "@/lib/dummy";
import ChatRoom from "./ChatRoom";

export const metadata: Metadata = { title: "대화 · BINGO" };

// 대화창 (담당: 남길). 매칭 하나 = 대화방 하나 (messages.match_id)
// 지금은 lib/dummy.ts 더미 메시지, "나" = DUMMY_ME_ID. 보낸 메시지는 화면에만 붙고 저장되지 않는다.
// DB 연결 시: messages 조회 + insert, Supabase Realtime으로 새 메시지 받기 (schema.sql에서 이미 켜 둠)
export default function ChatPage({ params }: PageProps<"/chat/[matchId]">) {
  return (
    <Suspense fallback={<BackHeader title="대화" />}>
      <Chat params={params} />
    </Suspense>
  );
}

async function Chat({ params }: { params: PageProps<"/chat/[matchId]">["params"] }) {
  const { matchId } = await params;
  const chat = getDummyChat(decodeURIComponent(matchId), DUMMY_ME_ID);
  if (!chat) notFound();

  return (
    <ChatRoom
      meId={DUMMY_ME_ID}
      partner={chat.partner}
      work={chat.work}
      matchType={chat.match.match_type}
      initialMessages={chat.messages}
      matchId={chat.match.id}
    />
  );
}
