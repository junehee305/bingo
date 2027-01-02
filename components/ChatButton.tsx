"use client";
// 대화하기 버튼 (담당: 준희). 앱 안의 대화창(/chat/[matchId])으로 이동한다.
// 사용: <ChatButton matchId={match.id} from="match" />
// (남길 추가) from: 어느 화면의 버튼인지 ("profile" | "match"). 누르면 행동 로그 chat_clicked를 남긴다 (lib/events.ts)
//   → 프로필 조회 · 매칭 확인 뒤 대화하기를 누른 비율 계산용. 기록은 화면 이동을 막지 않는다
import Link from "next/link";
import { sendEvent } from "@/lib/events";

type Props = { matchId: string; label?: string; from: "profile" | "match" };

export default function ChatButton({ matchId, label = "대화하기", from }: Props) {
  return (
    <Link
      href={`/chat/${matchId}`}
      onClick={() => void sendEvent("chat_clicked", { match_id: matchId, from })}
      className="tap-fill inline-flex h-11 w-full items-center justify-center rounded-lg bg-foreground text-base font-semibold text-background"
    >
      {label}
    </Link>
  );
}
