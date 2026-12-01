// 대화하기 버튼 (담당: 준희). 앱 안의 대화창(/chat/[matchId])으로 이동한다.
// 사용: <ChatButton matchId={match.id} />
import Link from "next/link";

export default function ChatButton({ matchId, label = "대화하기" }: { matchId: string; label?: string }) {
  return (
    <Link
      href={`/chat/${matchId}`}
      className="inline-flex w-full items-center justify-center rounded-lg bg-foreground py-2.5 text-sm font-semibold text-background"
    >
      {label}
    </Link>
  );
}
