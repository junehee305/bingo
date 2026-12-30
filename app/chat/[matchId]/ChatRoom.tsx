"use client";
// 대화창 화면 (담당: 남길): 위쪽 상대 정보 · 메시지 목록 · 아래 입력칸
// - 보내기: 말풍선을 바로 띄우고("보내는 중") sendMessage로 저장. 실패하면 "다시 보내기"
// - 실시간: Supabase Realtime으로 이 방의 새 메시지를 받는다. 방을 나가면 구독 해제
// - 내가 보낸 메시지는 실시간으로도 다시 들어오므로 같은 id면 한 번만 붙인다
// - 오른쪽 위 ⋮: 차단하기 / 차단 해제 (BlockMenu). 내가 차단한 방이면 입력칸 대신 안내.
//   상대가 차단 중에 보낸 메시지는 보안 규칙(RLS)이 처음 불러오기 · 실시간 모두에서 빼 준다
import { Fragment, useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import Avatar from "@/components/Avatar";
import BackHeader from "@/components/BackHeader";
import WorkCover from "@/components/WorkCover";
import { createClient } from "@/lib/supabase/client";
import type { Match, Message, Profile, Work } from "@/lib/types";
import { markChatRead, sendMessage } from "../actions";
import BlockMenu from "../BlockMenu";
import { MESSAGE_LIMIT, MESSAGE_MAX as MAX } from "../limits";

type Props = {
  matchId: string;
  meId: string;
  partner: Profile;
  work: Work | null;
  matchType: Match["match_type"];
  initialMessages: Message[];
  /** 내가 상대를 차단 중인지 */
  blocked: boolean;
};

/** 화면용 메시지: 내가 보낸 것은 저장 상태를 같이 들고 있다 */
type ChatMessage = Message & { status?: "sending" | "failed" };

const timeFormat = new Intl.DateTimeFormat("ko-KR", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Seoul" });
const dayFormat = new Intl.DateTimeFormat("ko-KR", { year: "numeric", month: "long", day: "numeric", weekday: "long", timeZone: "Asia/Seoul" });
const dayKey = (iso: string) => dayFormat.format(new Date(iso));
/** 상단 바 제목: 대화 종류 */
const TITLE = { different: "매칭 대화", common: "매칭 대화", taste: "매칭 대화", random: "매칭 대화", direct: "프로필에서 대화" };
/** 닉네임 아래 작은 글씨: 매칭 종류는 보여 주지 않는다 (작품이 있으면 작품만) */
const SUBLABEL: Record<Match["match_type"], string | null> = { different: null, common: null, taste: null, random: null, direct: null };

/** 같은 id면 새 것으로 바꾸고, 없으면 붙인 뒤 시간순 정렬 */
function upsert(list: ChatMessage[], msg: ChatMessage) {
  const exists = list.some((m) => m.id === msg.id);
  const next = exists ? list.map((m) => (m.id === msg.id ? msg : m)) : [...list, msg];
  return next.sort((a, b) => a.created_at.localeCompare(b.created_at));
}

export default function ChatRoom({ matchId, meId, partner, work, matchType, initialMessages, blocked }: Props) {
  const [messages, setMessages] = useState<ChatMessage[]>(initialMessages);

  // 다시 들어오면 Next.js가 숨겨 둔 이 화면을 그대로 보여 주면서 서버에서 새로 받은 메시지(initialMessages)만 바꿔 준다.
  // useState는 처음 값만 쓰므로, 바뀐 서버 메시지를 지금 목록에 합친다 (React 권장 방식: 그리는 중에 비교)
  const [lastInitial, setLastInitial] = useState(initialMessages);
  if (lastInitial !== initialMessages) {
    setLastInitial(initialMessages);
    setMessages(initialMessages.reduce(upsert, messages));
  }
  const [text, setText] = useState("");
  const bottomRef = useRef<HTMLDivElement>(null);
  // (준희 추가) 상대가 지금 이 방 화면을 보고 있는지 (실시간 presence). 보고 있으면 새 채팅 메일을 보내지 않는다
  const partnerHereRef = useRef(false);

  // 새 메시지가 붙으면 맨 아래로
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: "end" });
  }, [messages.length]);

  // (하연 추가) 방을 보고 있는 동안 메시지가 늘면 읽음으로 표시 → 채팅 안 읽은 수가 사라진다
  // 다른 화면에 갔다 돌아와 다시 보일 때도 다시 실행된다
  useEffect(() => {
    void markChatRead(matchId);
  }, [matchId, messages.length]);

  // 실시간 받기: 이 방(match_id)에 새 메시지가 저장되면 화면에 붙인다
  useEffect(() => {
    const supabase = createClient();
    let channel: ReturnType<typeof supabase.channel> | null = null;
    let closed = false;

    (async () => {
      // 로그인 정보를 실시간 서버에 먼저 넘긴다. 이게 없으면 보안 규칙이 "비로그인"으로 보고 메시지를 안 보내 준다
      await supabase.realtime.setAuth();
      if (closed) return;
      // (준희 추가) presence: 방 화면이 보이는 동안만 "이 방에 있음"으로 표시한다 (앱을 내리거나 나가면 바로 빠짐)
      channel = supabase
        .channel(`chat:${matchId}`, { config: { presence: { key: meId } } })
        .on("presence", { event: "sync" }, () => {
          partnerHereRef.current = !!channel && partner.id in channel.presenceState();
        })
        .on(
          "postgres_changes",
          { event: "INSERT", schema: "public", table: "messages", filter: `match_id=eq.${matchId}` },
          (payload) => setMessages((prev) => upsert(prev, payload.new as Message)),
        )
        .subscribe(async (status) => {
          if (status !== "SUBSCRIBED") return;
          if (document.visibilityState === "visible") void channel?.track({});
          // 듣기 시작한 뒤 최근 메시지를 한 번 더 받아 합친다.
          // 다른 화면에 갔다 돌아오면 Next.js가 이 화면을 지우지 않고 숨겨 뒀다가 그대로 다시 보여 주므로,
          // 자리를 비운 사이에 온 메시지는 이렇게 채워야 보인다.
          const { data } = await supabase
            .from("messages")
            .select("id, match_id, sender_id, content, created_at")
            .eq("match_id", matchId)
            .order("created_at", { ascending: false })
            .limit(MESSAGE_LIMIT);
          if (closed || !data) return;
          setMessages((prev) => (data as Message[]).reduce(upsert, prev));
        });
    })();

    // 화면을 내리면 방에서 빠지고, 다시 보이면 들어온다
    const onVisibility = () => {
      if (!channel) return;
      void (document.visibilityState === "visible" ? channel.track({}) : channel.untrack());
    };
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      closed = true;
      document.removeEventListener("visibilitychange", onVisibility);
      if (channel) supabase.removeChannel(channel);
    };
  }, [matchId, meId, partner.id]);

  async function deliver(msg: ChatMessage) {
    setMessages((prev) => upsert(prev, { ...msg, status: "sending" }));
    const result = await sendMessage(msg.id, matchId, msg.content, partnerHereRef.current);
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
      <BackHeader
        title={TITLE[matchType]}
        right={<BlockMenu partnerId={partner.id} partnerName={partner.nickname ?? "상대"} blocked={blocked} />}
      />

      {/* 상대(아이콘 · 닉네임 → 프로필) · 매칭 방이면 관점과 작품 */}
      <div className="flex items-center gap-3 border-b border-zinc-200 px-4 py-3 dark:border-zinc-800">
        <Avatar src={partner.avatar_url} href={`/profile/${partner.id}`} size={36} label={partner.nickname ?? undefined} />
        <div className="min-w-0 flex-1">
          <Link href={`/profile/${partner.id}`} className="tap-text block truncate text-sm font-semibold">
            {partner.nickname ?? "이름 없음"}
          </Link>
          {(SUBLABEL[matchType] || work) && (
            <p className="truncate text-xs text-zinc-500">
              {SUBLABEL[matchType]}
              {SUBLABEL[matchType] && work && " · "}
              {work && (
                <Link href={`/board/work/${work.id}`} className="tap-text font-semibold text-zinc-700 dark:text-zinc-300">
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
        {messages.length === 0 && !blocked && (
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
                <li className="flex items-center gap-3 py-2 text-xs text-zinc-400" aria-label={dayKey(msg.created_at)}>
                  <span className="h-px flex-1 bg-zinc-200 dark:bg-zinc-800" />
                  {dayKey(msg.created_at)}
                  <span className="h-px flex-1 bg-zinc-200 dark:bg-zinc-800" />
                </li>
              )}
              <li className={`flex items-end gap-2 ${mine ? "flex-row-reverse" : ""}`}>
                <p
                  className={`max-w-[75%] rounded-2xl px-4 py-2 text-base leading-relaxed whitespace-pre-wrap break-words ${
                    mine ? "rounded-br-sm bg-bubble-mine text-bubble-mine-foreground" : "rounded-bl-sm bg-zinc-100 dark:bg-zinc-800"
                  } ${msg.status === "sending" ? "opacity-50" : ""}`}
                >
                  {msg.content}
                </p>
                {msg.status === "failed" ? (
                  <button
                    type="button"
                    onClick={() => deliver(msg)}
                    className="tap-text shrink-0 text-xs font-semibold text-red-600"
                  >
                    다시 보내기
                  </button>
                ) : (
                  <time dateTime={msg.created_at} className="shrink-0 text-xs text-zinc-400">
                    {msg.status === "sending" ? "보내는 중" : timeFormat.format(new Date(msg.created_at))}
                  </time>
                )}
              </li>
            </Fragment>
          );
        })}
        <div ref={bottomRef} />
      </ol>

      {/* 입력칸. 내가 차단한 방이면 대신 안내 (같은 자리, 같은 높이) */}
      {blocked ? (
        <div className="fixed inset-x-0 bottom-0 z-10 border-t border-zinc-200 bg-background dark:border-zinc-800">
          <p className="mx-auto flex h-[3.75rem] max-w-md items-center justify-center px-4 text-center text-sm text-zinc-500 break-keep">
            차단한 사용자예요. 차단을 해제하면 대화할 수 있어요.
          </p>
        </div>
      ) : (
        <form
          onSubmit={send}
          className="fixed inset-x-0 bottom-0 z-10 border-t border-zinc-200 bg-background dark:border-zinc-800"
        >
          <div className="mx-auto flex max-w-md items-center gap-2 px-4 py-2">
            <input
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="메시지 보내기"
              maxLength={MAX}
              className="h-11 min-w-0 flex-1 rounded-lg border border-input bg-transparent px-4 text-base outline-none focus:border-foreground"
              aria-label="메시지"
            />
            <button
              type="submit"
              disabled={!text.trim()}
              className="tap-fill h-11 shrink-0 rounded-lg bg-foreground px-4 text-sm font-semibold text-background disabled:opacity-40"
            >
              보내기
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
