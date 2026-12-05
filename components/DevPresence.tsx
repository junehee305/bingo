"use client";
// 개발 중 배지 (담당: 준희). npm run dev로 켠 localhost 화면 오른쪽 아래에 떠서
// 지금 같이 개발 중인 팀원을 보여 준다. app/layout.tsx에서 개발 모드일 때만 붙는다 (배포 사이트에는 없음).
// - 🟢 개발 중: 최근 10분 안에 로컬호스트를 켰거나 프로젝트 파일을 수정함 (node_modules, .next, .git 제외)
// - 🟡 자리 비움: 로컬호스트는 켜져 있는데 10분 넘게 수정이 없음
// 모든 사람 이름 아래에 "○분 전 파일 수정"(고친 파일이 하나도 없으면 "○분 전 로컬호스트 접속")을 같이 보여 주고,
// 배지를 열 때마다 모두의 상태를 바로 갱신한다 (평소엔 1분마다).
// "작업 중인 파일 ○개 보기"를 누르면 바뀐 파일 목록이 펼쳐진다 (클코한테 "이 파일들 뭐야?"라고 물어보기용)
// - 목록에서 사라짐: 탭을 닫았거나, 서버를 껐거나, 노트북이 잠자기에 들어감 (Supabase Presence가 자동 처리)
// 이름은 브랜치 앞부분(junehee/... → 준희)으로 정해진다. 바꾸려면 .env.local에 DEV_NAME=이름
import { useEffect, useRef, useState, type ReactNode } from "react";
import { createClient } from "@/lib/supabase/client";

const ACTIVE_MS = 10 * 60 * 1000; // 10분
const CHECK_MS = 60 * 1000; // 1분마다 확인
const VERSION = 3; // 배지 버전. 같은 사람이 예전 버전 탭도 열어 두었으면 새 버전 정보를 쓴다
const REFRESH_GAP_MS = 3 * 1000; // 배지를 연달아 눌러도 3초에 한 번만 모두에게 갱신 요청

type Status = "active" | "away";
type Member = {
  name: string;
  branch: string | null;
  files: string[]; // 작업 중인 파일 (main과 다른 파일)
  uncommitted: string[]; // 그중 아직 커밋 안 한 파일 (로컬 수정)
  unpushed: string[]; // 커밋했지만 아직 푸시 안 한 파일 (커밋함). 둘 다 아니면 푸시함
  status: Status;
  lastSavedAt: number; // main에 안 합친 내 파일을 마지막으로 고친 시각 (없으면 0)
  startedAt: number; // 로컬호스트를 켠 시각
  v: number; // 배지 버전 (VERSION)
};
type Activity = Omit<Member, "status" | "v">;

export default function DevPresence() {
  const [members, setMembers] = useState<Member[]>([]);
  const [me, setMe] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  // "○분 전" 계산 기준 시각. 화면을 그리는 중에 Date.now()를 부르면 안 되므로(cacheComponents) 확인할 때마다 채운다
  const [now, setNow] = useState(0);
  // 배지를 열 때 부르는 함수: 내 상태를 바로 다시 알리고, 다른 사람들에게도 "지금 갱신해 줘" 신호를 보낸다
  const refreshAll = useRef<() => void>(() => {});

  useEffect(() => {
    const supabase = createClient();
    let channel: ReturnType<typeof supabase.channel> | null = null;
    let timer: ReturnType<typeof setInterval> | null = null;
    let closed = false;
    let last = ""; // 마지막으로 알린 내용 (바뀔 때만 다시 알림)

    async function report() {
      const res = await fetch("/api/dev-activity", { cache: "no-store" }).catch(() => null);
      if (!res?.ok || closed || !channel) return;
      const activity = (await res.json()) as Activity;
      setNow(Date.now());
      // 🟢/🟡 판단: 파일 수정과 로컬호스트를 켠 시각 중 더 최근 것
      const lastActive = Math.max(activity.lastSavedAt, activity.startedAt);
      const status: Status = Date.now() - lastActive < ACTIVE_MS ? "active" : "away";
      const member: Member = {
        name: activity.name,
        branch: activity.branch,
        files: activity.files,
        uncommitted: activity.uncommitted,
        unpushed: activity.unpushed,
        status,
        lastSavedAt: activity.lastSavedAt,
        startedAt: activity.startedAt,
        v: VERSION,
      };
      setMe(activity.name);
      const key = JSON.stringify(member);
      if (key === last) return;
      last = key;
      await channel.track(member);
    }

    (async () => {
      await supabase.realtime.setAuth();
      if (closed) return;
      channel = supabase
        .channel("dev-presence", { config: { presence: { key: crypto.randomUUID() } } })
        // 누가 배지를 열면 모두 바로 자기 상태를 다시 알린다 (1분을 기다리지 않게)
        .on("broadcast", { event: "refresh" }, () => void report())
        .on("presence", { event: "sync" }, () => {
          if (!channel) return;
          const all = Object.values(channel.presenceState<Partial<Member>>()).flat().map(normalize);
          setMembers(mergeByName(all));
        })
        .subscribe((status) => {
          if (status !== "SUBSCRIBED") return;
          last = ""; // 다시 연결되면(노트북을 다시 열면) 처음부터 다시 알린다
          void report();
        });
      timer = setInterval(() => void report(), CHECK_MS);

      let lastRefresh = 0;
      refreshAll.current = () => {
        void report();
        if (Date.now() - lastRefresh < REFRESH_GAP_MS) return;
        lastRefresh = Date.now();
        void channel?.send({ type: "broadcast", event: "refresh", payload: {} });
      };
    })();

    return () => {
      closed = true;
      if (timer) clearInterval(timer);
      if (channel) supabase.removeChannel(channel);
    };
  }, []);

  if (members.length === 0) return null;

  const active = members.filter((m) => m.status === "active");
  const away = members.filter((m) => m.status === "away");
  const activeCount = active.length;

  return (
    <div className="fixed right-3 bottom-20 z-20 text-xs">
      {open && (
        <div className="mb-2 min-w-48 space-y-3 rounded-xl border border-zinc-200 bg-background/95 p-3 shadow-lg backdrop-blur dark:border-zinc-800">
          {/* 초록(개발 중) 먼저, 노랑(자리 비움) 다음 */}
          <MemberGroup title="지금 개발 중인 팀원" icon="🟢" members={active} me={me} now={now} />
          <MemberGroup title="자리 비움" icon="🟡" members={away} me={me} now={now} />
        </div>
      )}
      <button
        type="button"
        onClick={() => {
          if (!open) refreshAll.current(); // 열 때 모두의 상태를 바로 갱신
          setOpen(!open);
        }}
        className="ml-auto block rounded-full border border-zinc-200 bg-background/95 px-3 py-1.5 font-semibold shadow-md backdrop-blur dark:border-zinc-800"
        aria-expanded={open}
        aria-label="개발 중인 팀원 보기"
      >
        {activeCount > 0 ? `🟢 ${activeCount}` : `🟡 ${members.length}`}
      </button>
    </div>
  );
}

/** 상태별 묶음 (사람이 없으면 묶음째 숨김) */
function MemberGroup({ title, icon, members, me, now }: { title: string; icon: string; members: Member[]; me: string | null; now: number }) {
  if (members.length === 0) return null;
  return (
    <ul className="space-y-2">
      <li className="font-semibold text-zinc-500">{title}</li>
      {members.map((m) => (
        <MemberRow key={m.name} member={m} icon={icon} isMe={m.name === me} now={now} />
      ))}
    </ul>
  );
}

/** 한 사람: 이름 · 브랜치 / ○분 전 파일 수정(또는 로컬호스트 접속) / 작업 중인 파일 ○개 보기 */
function MemberRow({ member: m, icon, isMe, now }: { member: Member; icon: string; isMe: boolean; now: number }) {
  const [showFiles, setShowFiles] = useState(false);
  return (
    <li>
      <div className="flex items-center gap-1.5">
        <span>{icon}</span>
        <span className="font-semibold">
          {m.name}
          {isMe && <span className="font-normal text-zinc-500"> (나)</span>}
        </span>
        <span className="truncate text-zinc-500">{m.branch ?? ""}</span>
      </div>
      {now > 0 && <Sub className="text-zinc-400">{lastActivity(m, now)}</Sub>}
      {m.files.length > 0 && (
        <Sub>
          <button
            type="button"
            onClick={() => setShowFiles((v) => !v)}
            className="text-zinc-500 underline-offset-2 hover:underline"
            aria-expanded={showFiles}
          >
            작업 중인 파일 {m.files.length}개 {showFiles ? "접기 ▴" : "보기 ▾"}
          </button>
        </Sub>
      )}
      {showFiles && (
        <ul className="mt-1 ml-5 max-h-40 overflow-y-auto rounded-md bg-zinc-100 p-2 font-mono text-[10px] leading-relaxed select-text dark:bg-zinc-900">
          {m.files.map((file) => (
            <li key={file} className="break-all">
              {file}
              {m.v >= 3 && <span className="font-sans text-zinc-400"> ({fileState(m, file)})</span>}
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}

/** 이름 아래 작은 줄 */
function Sub({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <p className={`max-w-64 pl-5 text-[11px] ${className}`}>{children}</p>;
}

/** 다른 사람이 예전 버전 배지를 쓰고 있으면 칸이 빠져 있을 수 있어서, 빈 값으로 채운다 */
function normalize(p: Partial<Member>): Member {
  return {
    name: p.name ?? "누군가",
    branch: p.branch ?? null,
    files: Array.isArray(p.files) ? p.files : [],
    uncommitted: Array.isArray(p.uncommitted) ? p.uncommitted : [],
    unpushed: Array.isArray(p.unpushed) ? p.unpushed : [],
    status: p.status === "active" ? "active" : "away",
    lastSavedAt: typeof p.lastSavedAt === "number" ? p.lastSavedAt : 0,
    startedAt: typeof p.startedAt === "number" ? p.startedAt : 0,
    v: typeof p.v === "number" ? p.v : 0,
  };
}

/** 고친 파일(main에 안 합친 내 파일)이 있으면 "파일 수정", 하나도 없으면 "로컬호스트 접속" */
function lastActivity(m: Member, now: number): string | null {
  // 예전 버전 배지(v<2)는 프로젝트 전체 수정 시각을 보내서, main pull만 해도 "파일 수정"이 된다. 고친 파일이 없으면 믿지 않는다
  if (m.lastSavedAt > 0 && (m.v >= 2 || m.files.length > 0)) return `${timeAgo(now - m.lastSavedAt)} 파일 수정`;
  if (m.startedAt > 0) return `${timeAgo(now - m.startedAt)} 로컬호스트 접속`;
  return null;
}

/** 파일 하나가 어디까지 갔는지: 로컬 수정 → 커밋함 → 푸시함 (여러 단계에 걸치면 덜 진행된 쪽) */
function fileState(m: Member, file: string): string {
  if (m.uncommitted.includes(file)) return "로컬 수정";
  if (m.unpushed.includes(file)) return "커밋함";
  return "푸시함";
}

/** 방금 / 15분 전 / 3시간 전 / 2일 전 */
function timeAgo(ms: number): string {
  const min = Math.floor(ms / 60000);
  if (min < 1) return "방금";
  if (min < 60) return `${min}분 전`;
  const hour = Math.floor(min / 60);
  if (hour < 24) return `${hour}시간 전`;
  return `${Math.floor(hour / 24)}일 전`;
}

/** 같은 사람이 탭을 여러 개 열었으면 하나로 합친다 (새 버전 → 개발 중 → 더 최근 순으로 고름) */
function mergeByName(all: Member[]): Member[] {
  const byName = new Map<string, Member>();
  for (const m of all) {
    const prev = byName.get(m.name);
    const better =
      !prev ||
      m.v > prev.v || // 새 버전 배지 정보 우선
      (m.v === prev.v &&
        ((prev.status === "away" && m.status === "active") || // 개발 중 우선
          (prev.status === m.status &&
            Math.max(m.lastSavedAt, m.startedAt) > Math.max(prev.lastSavedAt, prev.startedAt)))); // 더 최근 것
    if (better) byName.set(m.name, m);
  }
  return [...byName.values()].sort(
    (a, b) => (a.status === b.status ? a.name.localeCompare(b.name, "ko") : a.status === "active" ? -1 : 1),
  );
}
