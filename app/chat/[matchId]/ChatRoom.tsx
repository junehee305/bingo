"use client";
// 대화창 화면 (담당: 남길): 위쪽 상대 정보 · 메시지 목록 · 아래 입력칸
// - 보내기: 말풍선을 바로 띄우고("보내는 중") sendMessage로 저장. 실패하면 "다시 보내기"
// - 실시간: Supabase Realtime으로 이 방의 새 메시지를 받는다. 방을 나가면 구독 해제
// - 내가 보낸 메시지는 실시간으로도 다시 들어오므로 같은 id면 한 번만 붙인다
import { Fragment, useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import Avatar from "@/components/Avatar";
import BackHeader from "@/components/BackHeader";
import WorkCover from "@/components/WorkCover";
import { createClient } from "@/lib/supabase/client";
import type { Match, Message, Profile, Work } from "@/lib/types";
import { sendMessage } from "../actions";
import { MESSAGE_MAX as MAX } from "../limits";

type Props = {
  matchId: string;
  meId: string;
  partner: Profile;
  work: Work | null;
  matchType: Match["match_type"];
  initialMessages: Message[];
};

/** 화면용 메시지: 내가 보낸 것은 저장 상태를 같이 들고 있다 */
type ChatMessage = Message & { status?: "sending" | "failed" };

const timeFormat = new Intl.DateTimeFormat("ko-KR", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Seoul" });
const dayFormat = new Intl.DateTimeFormat("ko-KR", { year: "numeric", month: "long", day: "numeric", weekday: "long", timeZone: "Asia/Seoul" });
const dayKey = (iso: string) => dayFormat.format(new Date(iso));
/** 상단 바 제목: 대화 종류 */
const TITLE = { different: "매칭 대화", common: "매칭 대화", direct: "프로필에서 대화" };
/** 닉네임 아래 작은 글씨: 매칭 방만 관점 표시 */
const SUBLABEL = { different: "다른 관점", common: "같은 관점", direct: null };

/** 같은 id면 새 것으로 바꾸고, 없으면 붙인 뒤 시간순 정렬 */
function upsert(list: ChatMessage[], msg: ChatMessage) {
  const exists = list.some((m) => m.id === msg.id);
  const next = exists ? list.map((m) => (m.id === msg.id ? msg : m)) : [...list, msg];
  return next.sort((a, b) => a.created_at.localeCompare(b.created_at));
}

export default function ChatRoom({ matchId, meId, partner, work, matchType, initialMessages }: Props) {
  const [messages, setMessages] = useState<ChatMessage[]>(initialMessages);
  const [text, setText] = useState("");
  const bottomRef = useRef<HTMLDivElement>(null);

  // 새 메시지가 붙으면 맨 아래로
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: "end" });
  }, [messages.length]);

  // 실시간 받기: 이 방(match_id)에 새 메시지가 저장되면 화면에 붙인다
  useEffect(() => {
    const supabase = createClient();
    let channel: ReturnType<typeof supabase.channel> | null = null;
    let closed = false;

    (async () => {
      // 로그인 정보를 실시간 서버에 먼저 넘긴다. 이게 없으면 보안 규칙이 "비로그인"으로 보고 메시지를 안 보내 준다
      await supabase.realtime.setAuth();
      if (closed) return;
      channel = supabase
        .channel(`chat:${matchId}`)
        .on(
          "postgres_changes",
          { event: "INSERT", schema: "public", table: "messages", filter: `match_id=eq.${matchId}` },
          (payload) => setMessages((prev) => upsert(prev, payload.new as Message)),
        )
        .subscribe();
    })();

    return () => {
      closed = true;
      if (channel) supabase.removeChannel(channel);
    };
  }, [matchId]);

  async function deliver(msg: ChatMessage) {
    setMessages((prev) => upsert(prev, { ...msg, status: "sending" }));
    const result = await sendMessage(msg.id, matchId, msg.content);
    setMessages((prev) => upsert(prev, result.ok ? result.data : { ...msg, status: "failed" }));
  }

  function send(e: FormEvent) {
    e.preventDefault();
    const content = text.trim();
    if (!content || content.length > MAX) return;
    setText("");
    deliver({ id: crypto.randomUUID(), match_id: matchId, sender_id: meId, content, created_at: new Date().toISOString() });
  }

  return (
    <div className="flex min-h-screen flex-col">
      <BackHeader title={TITLE[matchType]} />

      {/* 상대(아이콘 · 닉네임 → 프로필) · 매칭 방이면 관점과 작품 */}
      <div className="flex items-center gap-3 border-b border-zinc-200 px-4 py-3 dark:border-zinc-800">
        <Avatar href={`/profile/${partner.id}`} size={36} label={partner.nickname ?? undefined} />
        <div className="min-w-0 flex-1">
          <Link href={`/profile/${partner.id}`} className="block truncate text-sm font-semibold">
            {partner.nickname ?? "이름 없음"}
          </Link>
          {(SUBLABEL[matchType] || work) && (
            <p className="truncate text-xs text-zinc-500">
              {SUBLABEL[matchType]}
              {SUBLABEL[matchType] && work && " · "}
              {work && (
                <Link href={`/board/work/${work.id}`} className="font-medium text-zinc-700 dark:text-zinc-300">
                  {work.title}
                </Link>
              )}
            </p>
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
        {messages.map((msg, i) => {
          const mine = msg.sender_id === meId;
          const newDay = i === 0 || dayKey(messages[i - 1].created_at) !== dayKey(msg.created_at);
          return (
            <Fragment key={msg.id}>
              {/* 날짜 구분선: 날이 바뀌는 곳마다 */}
              {newDay && (
                <li className="flex items-center gap-3 py-2 text-[11px] text-zinc-400" aria-label={dayKey(msg.created_at)}>
                  <span className="h-px flex-1 bg-zinc-200 dark:bg-zinc-800" />
                  {dayKey(msg.created_at)}
                  <span className="h-px flex-1 bg-zinc-200 dark:bg-zinc-800" />
                </li>
              )}
              <li className={`flex items-end gap-1.5 ${mine ? "flex-row-reverse" : ""}`}>
                <p
                  className={`max-w-[75%] rounded-2xl px-3.5 py-2 text-[15px] leading-relaxed whitespace-pre-wrap break-words ${
                    mine ? "rounded-br-sm bg-foreground text-background" : "rounded-bl-sm bg-zinc-100 dark:bg-zinc-800"
                  } ${msg.status === "sending" ? "opacity-50" : ""}`}
                >
                  {msg.content}
                </p>
                {msg.status === "failed" ? (
                  <button
                    type="button"
                    onClick={() => deliver(msg)}
                    className="shrink-0 text-[11px] font-semibold text-red-600"
                  >
                    다시 보내기
                  </button>
                ) : (
                  <time dateTime={msg.created_at} className="shrink-0 text-[10px] text-zinc-400">
                    {msg.status === "sending" ? "보내는 중" : timeFormat.format(new Date(msg.created_at))}
                  </time>
                )}
              </li>
            </Fragment>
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
