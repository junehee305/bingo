"use client";
// 하단 탭 (담당: 준희). app/layout.tsx에서 모든 화면 아래에 붙는다.
// 지금 주소를 읽으므로 layout에서 <Suspense>로 감싼다 (cacheComponents 규칙).
import Link from "next/link";
import { usePathname } from "next/navigation";
import ChatUnreadBadge from "./ChatUnreadBadge";

const TABS = [
  { href: "/", label: "홈" },
  { href: "/board", label: "게시판" },
  { href: "/match", label: "매칭" },
  { href: "/chat", label: "채팅" },
  { href: "/profile", label: "프로필" },
];

// 채팅 목록(/chat)에서는 보이고, 채팅방(/chat/…)에서는 숨긴다
const HIDDEN_ON = ["/login", "/onboarding", "/auth", "/chat/", "/privacy", "/match/start"];

export default function BottomTab() {
  const pathname = usePathname();
  if (HIDDEN_ON.some((path) => pathname.startsWith(path))) return null;
  return <TabBar pathname={pathname} />;
}

/** Suspense 대기 중에도 같은 모양을 보여 주기 위한 탭 (강조 없음) */
export function TabBar({ pathname }: { pathname?: string }) {
  return (
    <nav className="fixed inset-x-0 bottom-0 z-10 border-t border-zinc-200 bg-background/95 backdrop-blur dark:border-zinc-800">
      <ul className="mx-auto flex max-w-md">
        {TABS.map((tab) => {
          const active =
            pathname !== undefined &&
            (tab.href === "/" ? pathname === "/" : pathname.startsWith(tab.href));
          return (
            <li key={tab.href} className="flex-1">
              <Link
                href={tab.href}
                className={`tap relative block py-3 text-center text-sm ${active ? "font-semibold text-foreground" : "text-zinc-500"}`}
                aria-current={active ? "page" : undefined}
              >
                {/* 지금 있는 탭 표시 */}
                {active && <span className="absolute top-1 left-1/2 h-1.5 w-1.5 -translate-x-1/2 rounded-full bg-brand" aria-hidden />}
                <span className="relative">
                  {tab.label}
                  {/* (하연 추가) 채팅 안 읽은 수. 대기 중 모양(pathname 없음)에서는 세지 않는다 */}
                  {tab.href === "/chat" && pathname !== undefined && <ChatUnreadBadge pathname={pathname} />}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
