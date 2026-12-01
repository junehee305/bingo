"use client";
// 대화창 화면 (담당: 준희): 위쪽 상대 정보 · 메시지 목록 · 아래 입력칸
import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import Avatar from "@/components/Avatar";
import BackHeader from "@/components/BackHeader";
import WorkCover from "@/components/WorkCover";
import type { Match, Message, Profile, Work } from "@/lib/types";

type Props = {
  matchId: string;
  meId: string;
  partner: Profile;
  work: Work | null;
  matchType: Match["match_type"];
  initialMessages: Message[];
};

const MAX = 2000;
const timeFormat = new Intl.DateTimeFormat("ko-KR", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Seoul" });
const TYPE_LABEL = { different: "다른 관점으로 매칭", common: "같은 관점으로 매칭", direct: "프로필에서 대화" };

export default function ChatRoom({ matchId, meId, partner, work, matchType, initialMessages }: Props) {
  const [messages, setMessages] = useState(initialMessages);
  const [text, setText] = useState("");
  const bottomRef = useRef<HTMLDivElement>(null);

  // 새 메시지가 붙으면 맨 아래로
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: "end" });
  }, [messages.length]);

  function send(e: FormEvent) {
    e.preventDefault();
    const content = text.trim();
    if (!content || content.length > MAX) return;
    // 더미: 화면에만 붙인다. DB 연결 시 supabase.from('messages').insert({ match_id, sender_id: 나, content })
    setMessages((prev) => [
      ...prev,
      { id: crypto.randomUUID(), match_id: matchId, sender_id: meId, content, created_at: new Date().toISOString() },
    ]);
    setText("");
  }

  return (
    <div className="flex min-h-screen flex-col">
      <BackHeader title={partner.nickname ?? "대화"} />

      {/* 상대 · 연결된 작품 */}
      <div className="flex items-center gap-3 border-b border-zinc-200 px-4 py-3 dark:border-zinc-800">
        <Avatar href={`/profile/${partner.id}`} size={36} label={partner.nickname ?? undefined} />
        <div className="min-w-0 flex-1 text-xs text-zinc-500">
          <p>{TYPE_LABEL[matchType]}</p>
          {work && (
            <Link href={`/board/work/${work.id}`} className="font-semibold text-foreground">
              {work.title}
            </Link>
          )}
        </div>
        {work && <WorkCover work={work} size="sm" href={`/board/work/${work.id}`} />}
      </div>

      {/* 메시지 목록 */}
      <ol className="flex-1 space-y-2 px-4 py-4 pb-24">
        {messages.length === 0 && (
          <li className="py-16 text-center text-sm text-zinc-500">
            {partner.nickname ?? "상대"}님에게 첫 인사를 건네 보세요.
            {work && <br />}
            {work && `${work.title} 이야기로 시작해 보는 건 어때요?`}
          </li>
        )}
        {messages.map((msg) => {
          const mine = msg.sender_id === meId;
          return (
            <li key={msg.id} className={`flex items-end gap-1.5 ${mine ? "flex-row-reverse" : ""}`}>
              <p
                className={`max-w-[75%] rounded-2xl px-3.5 py-2 text-[15px] leading-relaxed whitespace-pre-wrap break-words ${
                  mine
                    ? "rounded-br-sm bg-foreground text-background"
                    : "rounded-bl-sm bg-zinc-100 dark:bg-zinc-800"
                }`}
              >
                {msg.content}
              </p>
              <time dateTime={msg.created_at} className="shrink-0 text-[10px] text-zinc-400">
                {timeFormat.format(new Date(msg.created_at))}
              </time>
            </li>
          );
        })}
        <div ref={bottomRef} />
      </ol>

      {/* 입력칸 */}
      <form
        onSubmit={send}
        className="fixed inset-x-0 bottom-0 z-10 border-t border-zinc-200 bg-background dark:border-zinc-800"
      >
        <div className="mx-auto flex max-w-md items-center gap-2 px-3 py-2">
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="메시지 보내기"
            maxLength={MAX}
            className="flex-1 rounded-full border border-zinc-300 bg-transparent px-4 py-2.5 text-[15px] outline-none focus:border-foreground dark:border-zinc-700"
            aria-label="메시지"
          />
          <button
            type="submit"
            disabled={!text.trim()}
            className="rounded-full bg-foreground px-4 py-2.5 text-sm font-semibold text-background disabled:opacity-30"
          >
            보내기
          </button>
        </div>
      </form>
    </div>
  );
}
