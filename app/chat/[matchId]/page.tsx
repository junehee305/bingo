import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import BackHeader from "@/components/BackHeader";
import ChatRoom from "./ChatRoom";
import OpenDirectChat from "./OpenDirectChat";
import { findDirectMatchId, getChat, getMyId, getProfile } from "../queries";

export const metadata: Metadata = { title: "대화 · BINGO" };

// 대화창 (담당: 남길). 매칭 하나 = 대화방 하나 (messages.match_id)
// - /chat/[matchId]: 그 방을 DB에서 불러온다. 없는 방이거나 내가 당사자가 아니면 404
// - /chat/direct-[상대 id]: 프로필 "대화하기". 상대와의 "프로필에서 대화" 방으로 보내고, 없으면 새로 만든다
// 주소 값과 DB 조회(로그인 쿠키)는 요청 때 정해지므로 <Suspense> 안에서 읽는다 (cacheComponents 규칙)
const DIRECT_PREFIX = "direct-";

export default function ChatPage({ params }: PageProps<"/chat/[matchId]">) {
  return (
    <Suspense fallback={<BackHeader title="대화" />}>
      <Chat params={params} />
    </Suspense>
  );
}

async function Chat({ params }: { params: PageProps<"/chat/[matchId]">["params"] }) {
  const matchId = decodeURIComponent((await params).matchId);
  const myId = await getMyId();
  if (!myId) redirect("/login");

  if (matchId.startsWith(DIRECT_PREFIX)) {
    const partnerId = matchId.slice(DIRECT_PREFIX.length);
    if (partnerId === myId) notFound();
    const partner = await getProfile(partnerId);
    if (!partner) notFound();

    // 이미 방이 있으면 바로 그 방으로. 없으면 "여는 중" 화면에서 만든다
    const existing = await findDirectMatchId(myId, partnerId);
    if (existing) redirect(`/chat/${existing}`);
    return <OpenDirectChat partnerId={partnerId} partnerName={partner.nickname ?? "대화"} />;
  }

  const chat = await getChat(matchId, myId);
  if (!chat) notFound();

  return (
    <ChatRoom
      meId={myId}
      partner={chat.partner}
      work={chat.work}
      matchType={chat.match.match_type}
      initialMessages={chat.messages}
      matchId={chat.match.id}
      blocked={chat.blocked}
    />
  );
}
